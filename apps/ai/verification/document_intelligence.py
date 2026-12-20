"""Advisory document routing. Raw OCR text never leaves this service; checked fields only on request."""
import os
import base64
import struct
import subprocess
import sys
from pathlib import Path
from engine import image_from_base64, quality, identity_document_quality, ocr_model, report_failure
from rules import normalize, name_in_text, both_readings, approx_contains

VERSION = 't14d-doc-v1'


def _label_found(label, text, joined):
    if f' {label} ' in text:
        return True
    # OCR drops spaces, misreads a letter now and then, and orders the parts of a title that
    # sits on one line left to right. Allow one slip per 8 letters for the whole title, or
    # every word of it present (one slip in words of 5+ letters).
    whole = label.replace(' ', '')
    if approx_contains(whole, joined, len(whole) // 8):
        return True
    return all(approx_contains(word, joined, 1 if len(word) >= 5 else 0) for word in label.split())


def classify(lines, candidates):
    text = f" {normalize(' '.join(lines))} "
    joined = text.replace(' ', '')[:20000]
    matches = []
    for item in candidates:
        # Require an explicit multiword label match. Descriptions may contain generic
        # words or other document names; they are not reliable identity evidence.
        labels = {normalize(label) for label in item['labels']}
        if any(len(label.split()) >= 2 and _label_found(label, text, joined) for label in labels):
            matches.append(item['key'])
    return matches[0] if len(matches) == 1 else None


def analyze_document(payload):
    from image_checks import document_issues, verdict
    result = {'version': VERSION, 'quality': 'unavailable', 'ocr': 'not_checked', 'suggestedKey': None, 'issues': []}
    try:
        image = image_from_base64(payload['image'])
    except Exception:
        return result
    try:
        result['issues'] = document_issues(image)
        result['quality'] = verdict(result['issues'])
    except Exception as error:
        report_failure('document photo check', error)
        result['quality'] = quality(image)
    if os.getenv('AI_OCR_ENABLED') != 'true':
        return result
    result['ocr'] = 'unavailable'
    try:
        from ocr_read import read_lines
        read = read_lines(image, ocr_model())
        lines = [line['text'] for line in read]
        if lines:
            result['ocr'] = 'pass'
            if result['quality'] == 'pass':
                result['suggestedKey'] = classify([both_readings(lines)], payload['candidates'])
                if payload.get('extract') == 'document':
                    result['fields'] = extracted_fields(image, read, 'document')
        else:
            result['ocr'] = 'review'
    except Exception as error:
        report_failure('document ocr', error)
    return result


def render_pdf_pages(raw):
    """Run the native renderer in a short-lived process; validate its framing."""
    proc = subprocess.run([sys.executable, str(Path(__file__).with_name('pdf_render.py'))],
                          input=raw, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                          timeout=20, check=True)
    data = proc.stdout
    if not 4 <= len(data) <= 4 + 5 * (4 + 2 * 1024 * 1024):
        raise ValueError('Invalid raster output')
    count = struct.unpack_from('!I', data)[0]
    if not 1 <= count <= 5:
        raise ValueError('Invalid page count')
    offset = 4
    for _ in range(count):
        size = struct.unpack_from('!I', data, offset)[0]
        offset += 4
        if not 0 < size <= 2 * 1024 * 1024 or offset + size > len(data):
            raise ValueError('Invalid frame')
        yield image_from_base64(base64.b64encode(data[offset:offset+size]).decode('ascii'))
        offset += size
    if offset != len(data):
        raise ValueError('Trailing raster output')


def page_quality(image):
    # Scanned paper is normally much brighter than a face photograph. Do not
    # apply the photo exposure ceiling to a document page. Heuristics only.
    import cv2
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    ink = float((gray < 190).mean())
    paper = float((gray > 210).mean())
    edges = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    return min(gray.shape) >= 240 and ink >= 0.005 and paper >= 0.02 and edges >= 15


def scan_pdf(raw):
    """OCR every rendered page, not hidden text layers; no partial positive advice."""
    lines = []
    all_readable = True
    for image in render_pdf_pages(raw):
        if not page_quality(image):
            all_readable = False
        page_lines = []
        for page in ocr_model().predict(image):
            page_lines.extend(str(text) for text in page['rec_texts'])
        if not normalize(' '.join(page_lines)):
            all_readable = False
        lines.append(both_readings(page_lines)[:12000])
    return lines, all_readable


def extracted_fields(image, read, kind):
    """Only values that passed strict checks. Returned to the caller, never logged or kept here."""
    from extract import image_document_fields
    try:
        fields = {}
        if kind == 'national_id':
            from ocr_read import read_national_id
            card = read_national_id(image, read)
            if card:
                fields.update(card)
            expiry = image_document_fields(image, read).get('expiresAt')
            if expiry:
                fields['cardExpiresAt'] = expiry
        else:
            fields.update(image_document_fields(image, read))
        return fields
    except Exception as error:
        report_failure('field extraction', error)
        return {}


def analyze_advisory(payload):
    """Advisory flags. Extracted fields only when the caller asks (`extract`); never raw text."""
    from image_checks import document_issues
    result = {'version': 't14d-doc-v2', 'quality': 'not_checked', 'ocr': 'unavailable',
              'suggestedKey': None, 'nameMatch': 'not_checked', 'issues': []}
    try:
        if payload['mimeType'] == 'application/pdf':
            scan_enabled = os.getenv('AI_PDF_SCAN_ENABLED') == 'true'
            if not scan_enabled and os.getenv('AI_PDF_TEXT_ENABLED') != 'true':
                return result
            raw = base64.b64decode(payload['image'], validate=True)
            if len(raw) > 5*1024*1024 or not raw.startswith(b'%PDF-'):
                return result
            if scan_enabled:
                if os.getenv('AI_OCR_ENABLED') != 'true':
                    return result
                lines, readable = scan_pdf(raw)
                result['quality'] = 'pass' if readable else 'review'
                if not readable:
                    result['ocr'] = 'review'
                    return result
            else:
                # Keep existing text-only mode opt-in and separate from visual OCR.
                proc = subprocess.run([sys.executable, str(Path(__file__).with_name('pdf_text.py'))],
                                      input=raw, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                                      timeout=12, check=True)
                lines = proc.stdout.decode('utf-8').splitlines()
        else:
            image = image_from_base64(payload['image'])
            # Explainable checks (measured, with reasons). The older single-score check also
            # rejected white paper and slightly soft photos, without saying why.
            try:
                result['issues'] = document_issues(image)
                result['quality'] = 'review' if result['issues'] else 'pass'
            except Exception as error:
                report_failure('document photo check', error)
                result['quality'] = identity_document_quality(image)
            if os.getenv('AI_OCR_ENABLED') != 'true':
                return result
            from ocr_read import read_lines
            read = read_lines(image, ocr_model())
            if payload.get('extract') in ('national_id', 'document') and result['quality'] == 'pass' and read:
                result['fields'] = extracted_fields(image, read, payload['extract'])
            lines = [both_readings([line['text'] for line in read])]
        lines = [' '.join(lines)[:60000]]
        if not normalize(lines[0]):
            result['ocr'] = 'review'
            return result
        result['ocr'] = 'pass'
        if result['quality'] != 'review':
            result['suggestedKey'] = classify(lines, payload['candidates'])
        name = normalize(payload['fullName'])
        if len(name.split()) >= 2:
            result['nameMatch'] = 'pass' if name_in_text(payload['fullName'], lines[0]) else 'review'
    except Exception as error:
        report_failure('document advisory', error)
    return result

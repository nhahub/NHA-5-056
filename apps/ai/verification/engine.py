"""Local CPU inference adapters. Model loading is lazy and single-flight at HTTP level."""
import base64
import io
import logging
import os
import threading
from functools import lru_cache
from rules import CHECKS, compare_identity, summarize

log = logging.getLogger('verification.ai')
_model_lock = threading.Lock()


def report_failure(stage, error):
    """Log which stage failed and the error type only: library messages can contain personal data."""
    missing = f' ({error.name})' if isinstance(error, ImportError) and error.name else ''  # a package name, never data
    log.warning('%s unavailable: %s%s', stage, type(error).__name__, missing)

MAX_FILE = 5 * 1024 * 1024
MAX_PIXELS = 16_000_000


def image_from_base64(value):
    from PIL import Image, ImageOps
    import numpy as np
    if not isinstance(value, str) or len(value) > ((MAX_FILE+2)//3)*4:
        raise ValueError('invalid image')
    raw = base64.b64decode(value, validate=True)
    if not raw or len(raw) > MAX_FILE:
        raise ValueError('invalid image')
    with Image.open(io.BytesIO(raw)) as img:
        if img.format not in ('JPEG', 'PNG', 'WEBP') or img.width * img.height > MAX_PIXELS or getattr(img, 'n_frames', 1) != 1:
            raise ValueError('unsupported image')
        img = ImageOps.exif_transpose(img).convert('RGB')
        img.thumbnail((2000, 2000))
        return np.ascontiguousarray(np.asarray(img)[:, :, ::-1])


def quality(img):
    import cv2
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    mean = float(gray.mean())
    sharpness = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    return 'pass' if min(gray.shape) >= 240 and 35 <= mean <= 225 and sharpness >= 35 else 'review'


def identity_document_quality(img):
    """Document-specific quality gate for front/back ID images."""
    import cv2
    import numpy as np
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    if min(gray.shape) < 240:
        return 'review'
    sharpness = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    if sharpness < 35:
        return 'review'
    mean = float(gray.mean())
    if mean < 35 or mean > 225:
        return 'review'
    saturation = hsv[:, :, 1]
    colored_fraction = float((saturation > 160).mean())
    if colored_fraction > 0.35:
        return 'review'
    near_dark = float((gray < 25).mean())
    if near_dark > 0.80:
        return 'review'
    border = max(4, int(min(gray.shape) * 0.04))
    border_pixels = np.concatenate((gray[:border].ravel(), gray[-border:].ravel(), gray[:, :border].ravel(), gray[:, -border:].ravel()))
    if float(np.std(border_pixels)) < 3.0:
        return 'review'
    return 'pass'


@lru_cache(maxsize=1)
def _face_model():
    from deepface import DeepFace
    return DeepFace


@lru_cache(maxsize=1)
def _ocr_model():
    from paddleocr import PaddleOCR
    return PaddleOCR(lang='ar', use_doc_orientation_classify=False, use_doc_unwarping=False, use_textline_orientation=False, device='cpu')


def face_model():
    with _model_lock:  # one load at a time (warm-up and a request may race)
        return _face_model()


def ocr_model():
    with _model_lock:
        return _ocr_model()


def found_faces(faces):
    """DeepFace returns the whole image with confidence 0 when it finds no face."""
    return [f for f in faces if 'confidence' not in f or float(f['confidence'] or 0) > 0]


def boolean_check(value):
    # Model contract: do not interpret strings, numbers or arbitrary objects as success.
    import numpy as np
    if not isinstance(value, (bool, np.bool_)):
        return 'unavailable'
    return 'pass' if value else 'review'


def analyze(payload):
    from image_checks import document_issues, selfie_issues, verdict
    checks = dict.fromkeys(CHECKS, 'not_checked')
    issues = {}
    images = {}
    for slot in ('front', 'back', 'selfie'):
        if not payload.get(slot):
            continue
        try:
            images[slot] = image_from_base64(payload[slot])
        except Exception:
            checks[slot+'_quality'] = 'unavailable'
            continue
        try:
            if slot == 'selfie':
                issues[slot] = selfie_issues(images[slot])
                checks[slot+'_quality'] = quality(images[slot])
            else:
                issues[slot] = document_issues(images[slot])
                checks[slot+'_quality'] = verdict(issues[slot])
        except Exception as error:
            report_failure(slot + ' photo check', error)
            checks[slot+'_quality'] = quality(images[slot])
    if os.getenv('AI_FACE_ENABLED') == 'true':
        checks['face_match'] = checks['anti_spoof'] = 'unavailable'
    if os.getenv('AI_FACE_ENABLED') == 'true' and 'front' in images and 'selfie' in images:
        try:
            model = face_model()
            # Anti-spoofing only on selfie, never on the printed ID portrait.
            front_faces = found_faces(model.extract_faces(images['front'], detector_backend='opencv', enforce_detection=False))
            selfie_faces = found_faces(model.extract_faces(images['selfie'], detector_backend='opencv', enforce_detection=False, anti_spoofing=True))
            if len(front_faces) == len(selfie_faces) == 1:
                real = selfie_faces[0].get('is_real')
                checks['anti_spoof'] = boolean_check(real)
                result = model.verify(images['front'], images['selfie'], model_name='Facenet', detector_backend='opencv', enforce_detection=True)
                checks['face_match'] = boolean_check(result.get('verified'))
            else:
                # No face, or several: a finding for staff, not a system failure.
                checks['face_match'] = checks['anti_spoof'] = 'review'
        except Exception as error:
            report_failure('face check', error)  # no exception strings: libraries may include sensitive payloads
    if os.getenv('AI_OCR_ENABLED') == 'true':
        checks['ocr'] = 'unavailable'
    if os.getenv('AI_OCR_ENABLED') == 'true' and 'front' in images:
        try:
            from ocr_read import read_lines, read_national_id
            model = ocr_model()
            read = read_lines(images['front'], model)
            lines = [line['text'] for line in read]
            if lines:
                checks['ocr'] = 'pass'
                checks['name_match'], checks['birth_match'] = compare_identity(lines, payload.get('fullName', ''), payload.get('birthDate', ''))
                if checks['birth_match'] != 'pass' and payload.get('birthDate'):
                    # The 14-digit number is where OCR slips most: read that line again, closer.
                    card = read_national_id(images['front'], read)
                    if card and card.get('birthDate') == payload['birthDate']:
                        checks['birth_match'] = 'pass'
            else:
                checks['ocr'] = 'review'
        except Exception as error:
            report_failure('ocr', error)
    # No issuer lookup or active liveness exists; those checks remain not_checked.
    return {'version': 't14b-ai-v1', 'checks': checks, 'recommendation': summarize(checks, back_required=payload.get('back') is not None),
            'issues': issues}

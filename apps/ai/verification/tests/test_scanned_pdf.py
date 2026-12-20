import base64
import io
import os
import sys
import unittest
from importlib.util import find_spec
from unittest.mock import patch
from PIL import Image, ImageDraw
from pypdf import PdfReader, PdfWriter
from document_intelligence import analyze_advisory, render_pdf_pages


def pdf_fixture(pages=1):
    # Synthetic bars exercise the actual rasterizer and image-quality path.
    images = []
    for _ in range(pages):
        image = Image.new('RGB', (800, 1000), (255, 255, 255))
        draw = ImageDraw.Draw(image)
        for y in range(50, 950, 35):
            draw.rectangle((70, y, 730, y + 12), fill='black')
        images.append(image)
    stream = io.BytesIO()
    images[0].save(stream, format='PDF', save_all=True, append_images=images[1:])
    return stream.getvalue()


@unittest.skipUnless(sys.platform == 'linux' and find_spec('pypdfium2'), 'Linux PDF renderer unavailable')
class ScanTests(unittest.TestCase):
    def setUp(self):
        self.env = patch.dict(os.environ, {'AI_PDF_SCAN_ENABLED':'true', 'AI_OCR_ENABLED':'true', 'AI_PDF_TEXT_ENABLED':'false'})
        self.env.start()

    def tearDown(self):
        self.env.stop()

    def payload(self, raw):
        return {'image':base64.b64encode(raw).decode(), 'mimeType':'application/pdf',
                'candidates':[{'key':'license','labels':['Practice license','ترخيص مزاولة المهنة']}], 'fullName':'Synthetic Test'}

    def test_real_multipage_raster(self):
        frames = list(render_pdf_pages(pdf_fixture(2)))
        self.assertEqual(len(frames), 2)
        for frame in frames:
            self.assertEqual(frame.shape[2], 3)
            self.assertLessEqual(max(frame.shape), 1800)

    def test_scanned_pdf_no_text_layer_with_advisory_ocr(self):
        raw = pdf_fixture(2)
        self.assertFalse(any(p.extract_text().strip() for p in PdfReader(io.BytesIO(raw)).pages))
        class OCR:
            calls = 0
            def predict(self, image):
                self.calls += 1
                return [{'rec_texts':['Practice license', 'Synthetic Test']}]
        model = OCR()
        with patch('document_intelligence.ocr_model', return_value=model):
            result = analyze_advisory(self.payload(raw))
        self.assertEqual(model.calls, 2)
        self.assertEqual(result['ocr'], 'pass')
        self.assertEqual(result['suggestedKey'], 'license')
        self.assertEqual(result['nameMatch'], 'pass')
        self.assertNotIn('Synthetic', str(result))

    def test_partial_ocr_never_returns_positive_advice(self):
        class OCR:
            calls = 0
            def predict(self, image):
                self.calls += 1
                return [{'rec_texts':['Practice license Synthetic Test'] if self.calls == 1 else []}]
        with patch('document_intelligence.ocr_model', return_value=OCR()):
            result = analyze_advisory(self.payload(pdf_fixture(2)))
        self.assertEqual(result['ocr'], 'review')
        self.assertIsNone(result['suggestedKey'])
        self.assertEqual(result['nameMatch'], 'not_checked')

    def test_invalid_encrypted_and_oversized_page_count(self):
        writer = PdfWriter()
        writer.add_blank_page(width=300, height=300)
        writer.encrypt('')
        stream = io.BytesIO(); writer.write(stream)
        for raw in [b'%PDF-invalid', stream.getvalue(), pdf_fixture(6)]:
            with self.subTest(length=len(raw)), patch('document_intelligence.ocr_model') as model:
                result = analyze_advisory(self.payload(raw))
                self.assertEqual(result['ocr'], 'unavailable')
                self.assertIsNone(result['suggestedKey'])
                model.assert_not_called()

    def test_disabled_ocr_does_not_render_or_fallback(self):
        with patch.dict(os.environ, {'AI_OCR_ENABLED':'false', 'AI_PDF_TEXT_ENABLED':'true'}), patch('document_intelligence.render_pdf_pages') as renderer:
            result = analyze_advisory(self.payload(pdf_fixture()))
        renderer.assert_not_called()
        self.assertEqual(result['ocr'], 'unavailable')

    def test_blank_scan_never_returns_positive_advice(self):
        stream = io.BytesIO(); Image.new('RGB',(800,1000),'white').save(stream,format='PDF')
        class OCR:
            def predict(self,image): return [{'rec_texts':['Practice license Synthetic Test']}]
        with patch('document_intelligence.ocr_model',return_value=OCR()):
            result=analyze_advisory(self.payload(stream.getvalue()))
        self.assertEqual(result['ocr'],'review')
        self.assertIsNone(result['suggestedKey'])

    def test_renderer_failure_is_manual(self):
        with patch('document_intelligence.render_pdf_pages', side_effect=TimeoutError()):
            result = analyze_advisory(self.payload(pdf_fixture()))
        self.assertEqual(result['ocr'], 'unavailable')
        self.assertIsNone(result['suggestedKey'])

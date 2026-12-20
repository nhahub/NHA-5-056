"""Photo checks with reasons, the face/no-face contract, name matching and /ready.

Synthetic shapes only (a light card with dark "text" bars on a desk colour). No real documents,
faces or personal data.
"""
import base64
import io
import logging
import os
import unittest
from unittest.mock import Mock, patch

import cv2
import numpy as np
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw, ImageFilter

from engine import analyze, image_from_base64
from image_checks import DOC_REASONS, SELFIE_REASONS, document_issues
from main import app
from rules import name_in_text


def card(size=(1012, 638)):
    image = Image.new('RGB', size, (236, 240, 236))
    draw = ImageDraw.Draw(image)
    draw.rectangle((46, 120, 296, 430), fill=(150, 156, 166))
    for row, (y, length) in enumerate(((140, 330), (215, 420), (310, 300), (370, 360), (500, 520))):
        for x in range(size[0] - 60 - length, size[0] - 60, 26):
            draw.rectangle((x, y, x + 16 + (row * 3 + x) % 7, y + 34), fill=(30, 30, 35))
    return image


def on_desk(doc, fill=0.75, shift=(0.0, 0.0), canvas=(1600, 1200)):
    desk = Image.new('RGB', canvas, (120, 92, 60))
    scale = fill * min(canvas[0] / doc.width, canvas[1] / doc.height)
    doc = doc.resize((round(doc.width * scale), round(doc.height * scale)))
    x = round((canvas[0] - doc.width) / 2 + shift[0] * canvas[0])
    y = round((canvas[1] - doc.height) / 2 + shift[1] * canvas[1])
    desk.paste(doc, (x, y))
    return desk


def bgr(image):
    return np.ascontiguousarray(np.asarray(image.convert('RGB'))[:, :, ::-1])


def b64(image):
    stream = io.BytesIO()
    image.save(stream, format='JPEG', quality=90)
    return base64.b64encode(stream.getvalue()).decode()


class DocumentPhotoChecks(unittest.TestCase):
    def issues(self, image):
        found = document_issues(bgr(image))
        self.assertTrue(set(found) <= set(DOC_REASONS))
        return found

    def test_good_photo_and_close_scan_pass(self):
        self.assertEqual(self.issues(on_desk(card())), [])
        self.assertEqual(self.issues(card()), [])

    def test_each_problem_names_its_reason(self):
        good = on_desk(card())
        self.assertIn('blurry', self.issues(good.filter(ImageFilter.GaussianBlur(5))))
        dark = Image.fromarray((np.asarray(good).astype(np.float32) * 0.2).astype(np.uint8))
        self.assertIn('too_dark', self.issues(dark))
        self.assertIn('cut_off', self.issues(on_desk(card(), fill=0.8, shift=(0.24, 0))))
        self.assertIn('too_far', self.issues(on_desk(card(), fill=0.3)))
        self.assertIn('too_small', self.issues(card().resize((300, 189))))

    def test_glare_on_a_card(self):
        image = on_desk(card())
        draw = ImageDraw.Draw(image)
        for radius, shade in ((150, 246), (120, 252), (95, 255)):
            draw.ellipse((1100 - radius, 560 - radius, 1100 + radius, 560 + radius), fill=(shade, shade, shade))
        self.assertIn('glare', self.issues(image))

    def test_shake_is_reported(self):
        image = np.asarray(on_desk(card()))
        kernel = np.zeros((25, 25), np.float32)
        kernel[12, :] = 1 / 25
        self.assertIn('blurry', self.issues(Image.fromarray(cv2.filter2D(image, -1, kernel))))


class IdentityContract(unittest.TestCase):
    def setUp(self):
        self.env = patch.dict(os.environ, {'AI_FACE_ENABLED': 'true', 'AI_OCR_ENABLED': 'false'})
        self.env.start()
        self.addCleanup(self.env.stop)
        self.face = Mock()
        patcher = patch('engine.face_model', return_value=self.face)
        patcher.start()
        self.addCleanup(patcher.stop)
        self.payload = dict(front=b64(on_desk(card())), selfie=b64(card()), fullName='Synthetic Person', birthDate='1999-01-01')

    def test_issues_per_photo_use_known_codes_only(self):
        self.face.extract_faces.side_effect = [[{'confidence': 0.9}], [{'confidence': 0.9, 'is_real': True}]]
        self.face.verify.return_value = {'verified': True}
        result = analyze({**self.payload, 'back': b64(on_desk(card()).filter(ImageFilter.GaussianBlur(5)))})
        self.assertEqual(result['issues']['front'], [])
        self.assertIn('blurry', result['issues']['back'])
        self.assertEqual(result['checks']['back_quality'], 'review')
        self.assertTrue(set(result['issues']['selfie']) <= set(SELFIE_REASONS))
        self.assertNotIn('Synthetic', str(result))

    def test_no_face_is_a_finding_not_an_outage(self):
        # DeepFace returns the whole image with confidence 0 when there is no face.
        self.face.extract_faces.side_effect = [[{'confidence': 0.9}], [{'confidence': 0, 'is_real': True}]]
        result = analyze(self.payload)
        self.assertEqual(result['checks']['face_match'], 'review')
        self.assertEqual(result['checks']['anti_spoof'], 'review')
        self.face.verify.assert_not_called()

    def test_failures_are_logged_by_type_only(self):
        self.face.extract_faces.side_effect = RuntimeError('secret national id 29901011234567')
        with self.assertLogs('verification.ai', level=logging.WARNING) as logs:
            result = analyze(self.payload)
        self.assertEqual(result['checks']['face_match'], 'unavailable')
        self.assertIn('face check unavailable: RuntimeError', logs.output[0])
        self.assertNotIn('29901011234567', ' '.join(logs.output))


class NameMatching(unittest.TestCase):
    def test_spelling_variants_and_line_breaks(self):
        self.assertTrue(name_in_text('محمد احمد على حسن', 'محمد\nأحمد علي حسن ١٢ شارع النصر'))
        self.assertTrue(name_in_text('سارة محمود عبد الله سالم', 'ساره محمود عبدالله سالم'))
        self.assertTrue(name_in_text('ياسمين عبدالرحمن فؤاد', 'ياسمين عبدالرحمان فؤاد'))

    def test_different_or_missing_names_stay_for_review(self):
        self.assertFalse(name_in_text('محمود أحمد علي حسن', 'محمد أحمد علي حسن'))
        self.assertFalse(name_in_text('سلمان أحمد', 'سليمان أحمد'))
        self.assertFalse(name_in_text('محمد أحمد علي حسن', 'محمد أحمد حسن'))
        self.assertFalse(name_in_text('محمد أحمد علي حسن', 'حسن علي أحمد محمد'))
        self.assertFalse(name_in_text('محمد أحمد', 'محمد شارع النصر سموحة الاسكندرية أحمد'))
        self.assertFalse(name_in_text('محمد', 'محمد أحمد'))


class ArabicOcrOrder(unittest.TestCase):
    """PaddleOCR's Arabic model returns lines reversed (seen on the real model, synthetic card)."""

    def test_reversed_lines_still_match_name_and_number(self):
        from rules import compare_identity
        lines = ['دمحم', 'نسح يلع دمحأ', '٤٣٢١٠١٠٥١٥٠٠٩٢']  # محمد / أحمد علي حسن / 29005150101234
        self.assertEqual(compare_identity(lines, 'محمد أحمد علي حسن', '1990-05-15'), ('pass', 'pass'))
        self.assertEqual(compare_identity(lines, 'منى إبراهيم سعيد فرج', '1999-07-30'), ('review', 'review'))

    def test_document_type_from_reversed_lines_with_a_missing_space(self):
        from document_intelligence import classify
        from rules import both_readings
        candidates = [{'key': 'syndicate_card', 'labels': ['كارنيه نقابة التمريض']},
                      {'key': 'nursing_license', 'labels': ['ترخيص مزاولة مهنة التمريض']}]
        self.assertEqual(classify([both_readings(['ضيرمتلا ةباقنهينراك'])], candidates), 'syndicate_card')
        self.assertEqual(classify([both_readings(['ضيرمتلا ةنهم ةلوازم صيخرت'])], candidates), 'nursing_license')


class RealOcrSlips(unittest.TestCase):
    """Lines exactly as the Arabic OCR model returned them on the synthetic self-test samples."""

    def test_names_with_dropped_spaces_line_up_with_whole_words(self):
        from rules import compare_identity
        self.assertEqual(compare_identity(['نسحيلع دمحأدمحم'], 'محمد أحمد علي حسن', '')[0], 'pass')
        self.assertEqual(compare_identity(['جرف ديعس ميهاربإىنم'], 'منى إبراهيم سعيد فرج', '')[0], 'pass')
        # "رسميا" + "حمد" must not be read as "احمد": the OCR lost a letter, staff check it.
        lines = ['ايمسر ادنتسم تسيل رابتخا ةقاطب', 'دمح', 'فسوي لماك ىفطصم']
        self.assertEqual(compare_identity(lines, 'أحمد مصطفى كامل يوسف', '')[0], 'review')

    def test_titles_with_a_missing_letter_or_swapped_parts(self):
        from document_intelligence import classify
        from rules import both_readings
        candidates = [{'key': 'nursing_license', 'labels': ['ترخيص مزاولة مهنة التمريض']},
                      {'key': 'physio_license', 'labels': ['ترخيص مزاولة مهنة العلاج الطبيعي']},
                      {'key': 'graduation', 'labels': ['شهادة تخرج كلية التمريض']}]
        self.assertEqual(classify([both_readings(['يعيبطلا جالعلا ةنهم ةلوازم صيخر'])], candidates), 'physio_license')
        self.assertEqual(classify([both_readings(['ةيردنكسإلا ةعماج ضيرمتلا ةيلك', 'ضيرمتلاةبلك', 'جرختةداهش'])], candidates), 'graduation')
        self.assertIsNone(classify([both_readings(['ةداهشلا هذه رودص خيرات'])], candidates))


class ServiceContract(unittest.TestCase):
    def setUp(self):
        self.env = patch.dict(os.environ, {'VERIFICATION_AI_SECRET': 'a' * 40, 'AI_DOCUMENT_ENABLED': 'true',
                                           'AI_OCR_ENABLED': 'false', 'AI_FACE_ENABLED': 'false'})
        self.env.start()
        self.client = TestClient(app)
        self.headers = {'Authorization': 'Bearer ' + 'a' * 40}

    def tearDown(self):
        self.client.close()
        self.env.stop()

    def test_document_reasons_are_returned(self):
        candidates = [{'key': 'license', 'labels': ['Practice license']}]
        blurred = on_desk(card()).filter(ImageFilter.GaussianBlur(5))
        result = self.client.post('/v1/document', headers=self.headers, json={'image': b64(blurred), 'candidates': candidates}).json()
        self.assertEqual(result['quality'], 'review')
        self.assertIn('blurry', result['issues'])
        good = self.client.post('/v1/document', headers=self.headers, json={'image': b64(on_desk(card())), 'candidates': candidates}).json()
        self.assertEqual((good['quality'], good['issues']), ('pass', []))

    def test_white_paper_is_not_rejected_and_problems_say_why(self):
        page = Image.new('RGB', (1240, 1754), (252, 251, 246))
        draw = ImageDraw.Draw(page)
        for y in range(300, 1500, 90):
            for x in range(160, 1080, 40):
                draw.rectangle((x, y, x + 26, y + 30), fill=(25, 25, 25))
        payload = {'mimeType': 'image/jpeg', 'fullName': 'Synthetic Person', 'candidates': [{'key': 'license', 'labels': ['Practice license']}]}
        good = self.client.post('/v1/document-advisory', headers=self.headers, json={**payload, 'image': b64(on_desk(page, fill=0.85))}).json()
        self.assertEqual((good['quality'], good['issues']), ('pass', []))
        blurred = self.client.post('/v1/document-advisory', headers=self.headers, json={**payload, 'image': b64(on_desk(page, fill=0.85).filter(ImageFilter.GaussianBlur(6)))}).json()
        self.assertEqual(blurred['quality'], 'review')
        self.assertIn('blurry', blurred['issues'])

    def test_ready_needs_the_secret_and_reports_states(self):
        self.assertEqual(self.client.get('/ready').status_code, 401)
        body = self.client.get('/ready', headers=self.headers).json()
        self.assertEqual(body['models'], {'face': 'off', 'ocr': 'off', 'photo_checks': 'ready'})
        self.assertTrue(body['ready'])

    def test_ready_reports_a_broken_model(self):
        with patch.dict(os.environ, {'AI_OCR_ENABLED': 'true'}), patch('readiness.ocr_model', side_effect=ImportError('x')):
            body = self.client.get('/ready', headers=self.headers).json()
        self.assertFalse(body['ready'])
        self.assertEqual(body['models']['ocr'], 'failed')


if __name__ == '__main__':
    unittest.main()

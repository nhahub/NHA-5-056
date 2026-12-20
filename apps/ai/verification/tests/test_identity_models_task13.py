"""Real decoder/quality + mocked model adapters. No weights or biometric fixtures."""
import base64
import io
import os
import unittest
from unittest.mock import Mock, patch
from PIL import Image, ImageDraw
import numpy as np
from engine import analyze, boolean_check, identity_document_quality
from rules import summarize, CHECKS


def photo():
    image = Image.new('RGB', (480, 320), 'white')
    draw = ImageDraw.Draw(image)
    for x in range(0, 480, 20):
        draw.rectangle((x, 0, x + 9, 319), fill='black')
    stream = io.BytesIO()
    image.save(stream, format='PNG')
    return base64.b64encode(stream.getvalue()).decode()


class IdentityModelContract(unittest.TestCase):
    def setUp(self):
        self.env = patch.dict(os.environ, {'AI_FACE_ENABLED':'true', 'AI_OCR_ENABLED':'true'})
        self.env.start()
        self.addCleanup(self.env.stop)
        self.payload = dict(front=photo(), selfie=photo(), back=photo(), fullName='أحمد محمد', birthDate='1999-01-01')
        self.face = Mock()
        self.face.extract_faces.side_effect = [[{}], [{'is_real': np.bool_(True)}]]
        self.face.verify.return_value = {'verified': True}
        self.ocr = Mock()
        self.ocr.predict.return_value = [{'rec_texts':['أحمد محمد','٢٩٩٠١٠١١٢٣٤٥٦٧']}]
        for target, model in [('engine.face_model',self.face), ('engine.ocr_model',self.ocr)]:
            patcher = patch(target, return_value=model)
            patcher.start()
            self.addCleanup(patcher.stop)

    def test_positive_advisory(self):
        result = analyze(self.payload)
        self.assertEqual(result['recommendation'], 'prechecks_passed')
        for key in ('face_match','anti_spoof','ocr','name_match','birth_match'):
            self.assertEqual(result['checks'][key], 'pass')
        self.assertEqual(result['checks']['active_liveness'], 'not_checked')
        self.assertEqual(result['checks']['document_authenticity'], 'not_checked')
        self.assertNotIn(self.payload['fullName'], str(result))
        self.assertNotIn('٢٩٩٠١٠١١٢٣٤٥٦٧', str(result))

    def test_selfie_only_passive_spoofing(self):
        analyze(self.payload)
        front, selfie = self.face.extract_faces.call_args_list
        self.assertNotIn('anti_spoofing', front.kwargs)
        self.assertIs(selfie.kwargs['anti_spoofing'], True)

    def test_mismatch(self):
        self.face.verify.return_value = {'verified':False}
        result = analyze(self.payload)
        self.assertEqual(result['checks']['face_match'],'review')
        self.assertEqual(result['recommendation'],'additional_review')

    def test_spoof(self):
        self.face.extract_faces.side_effect = [[{}],[{'is_real':False}]]
        result = analyze(self.payload)
        self.assertEqual(result['checks']['anti_spoof'],'review')
        self.assertEqual(result['recommendation'],'additional_review')

    def test_multiple_faces(self):
        self.face.extract_faces.side_effect = [[{}],[{},{}]]
        result = analyze(self.payload)
        self.assertEqual(result['checks']['face_match'],'review')
        self.face.verify.assert_not_called()

    def test_malformed_boolean(self):
        self.face.extract_faces.side_effect = [[{}],[{'is_real':'false'}]]
        self.face.verify.return_value = {'verified':'false'}
        result = analyze(self.payload)
        self.assertEqual(result['checks']['face_match'],'unavailable')
        self.assertEqual(result['checks']['anti_spoof'],'unavailable')
        self.assertEqual(result['recommendation'],'manual_review')
        for value in (None, 1, [], {}, 'true'):
            self.assertEqual(boolean_check(value),'unavailable')

    def test_missing_model(self):
        self.face.extract_faces.side_effect = ImportError('sensitive test error')
        self.ocr.predict.side_effect = RuntimeError('sensitive test error')
        result = analyze(self.payload)
        self.assertEqual(result['recommendation'],'manual_review')
        for key in ('face_match','anti_spoof','ocr'):
            self.assertEqual(result['checks'][key],'unavailable')
        self.assertNotIn('sensitive',str(result))

    def test_corrupt_front(self):
        result = analyze({**self.payload,'front':'bad'})
        for key in ('front_quality','face_match','anti_spoof','ocr'):
            self.assertEqual(result['checks'][key],'unavailable')
        self.face.extract_faces.assert_not_called()

    def test_corrupt_back(self):
        result = analyze({**self.payload,'back':'bad'})
        self.assertEqual(result['checks']['back_quality'],'unavailable')
        self.assertEqual(result['recommendation'],'manual_review')

    def test_identity_document_colored_obstruction_is_review(self):
        colored = np.zeros((480, 640, 3), dtype=np.uint8)
        colored[:, :, 2] = 255
        self.assertEqual(identity_document_quality(colored),'review')

    def test_identity_document_solid_dark_obstruction_is_review(self):
        dark = np.zeros((480, 640, 3), dtype=np.uint8)
        self.assertEqual(identity_document_quality(dark),'review')

    def test_optional_back(self):
        result = analyze({**self.payload,'back':None})
        self.assertEqual(result['checks']['back_quality'],'not_checked')
        self.assertEqual(result['recommendation'],'prechecks_passed')

    def test_malformed_ocr(self):
        self.ocr.predict.return_value = [{'rec_texts':'not a list'}]
        result = analyze(self.payload)
        self.assertEqual(result['checks']['ocr'],'unavailable')
        self.assertEqual(result['recommendation'],'manual_review')

    def test_empty_ocr(self):
        self.ocr.predict.return_value = [{'rec_texts':[' ','']}]
        result = analyze(self.payload)
        self.assertEqual(result['checks']['ocr'],'review')
        self.assertEqual(result['recommendation'],'manual_review')

    def test_disabled_flags(self):
        with patch.dict(os.environ, {'AI_FACE_ENABLED':'false','AI_OCR_ENABLED':'false'}):
            result = analyze(self.payload)
        self.assertEqual(result['checks']['face_match'],'not_checked')
        self.assertEqual(result['checks']['ocr'],'not_checked')
        self.face.extract_faces.assert_not_called()
        self.ocr.predict.assert_not_called()

    def test_recommendation_required_back(self):
        checks = dict.fromkeys(CHECKS,'pass')
        checks['back_quality'] = 'not_checked'
        self.assertEqual(summarize(checks,back_required=True),'manual_review')
        self.assertEqual(summarize(checks),'prechecks_passed')

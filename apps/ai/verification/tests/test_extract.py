import base64
import json
import os
import unittest
from datetime import date
from pathlib import Path
from unittest.mock import patch

import cv2
from fastapi.testclient import TestClient

import digits
from document_intelligence import analyze_advisory, analyze_document
from extract import parse_national_id, national_id_from_options, logical_lines, image_document_fields
from main import app
from ocr_read import read_national_id

TODAY = date(2026, 12, 17)
FIXTURES = Path(__file__).with_name('fixtures')
CASES = json.loads((FIXTURES / 'ocr_lines.json').read_text(encoding='utf-8'))
# Synthetic numbers that pass every rule (not real people).
MAN = '29005151334717'      # 1990-05-15, Sharqia, male
WOMAN = '30103010212348'    # 2001-03-01, Alexandria, female


def image(case):
    return cv2.imread(str(FIXTURES / CASES[case]['image']))


class NationalIdRules(unittest.TestCase):
    def test_reads_what_the_number_says(self):
        self.assertEqual(parse_national_id(MAN, TODAY), {'nationalId': MAN, 'birthDate': '1990-05-15',
                                                        'gender': 'male', 'governorate': 'sharqia'})
        self.assertEqual(parse_national_id(WOMAN, TODAY)['gender'], 'female')
        self.assertEqual(parse_national_id(WOMAN, TODAY)['birthDate'], '2001-03-01')

    def test_arabic_digits(self):
        self.assertEqual(parse_national_id('٢٩٠٠٥١٥١٣٣٤٧١٧', TODAY)['nationalId'], MAN)

    def test_rejects_anything_unsure(self):
        for bad in ('2900515133471',        # 13 digits
                    '290051513347170',      # 15 digits
                    '19005151334717',       # century 1
                    '29013151334717',       # month 13
                    '29002301334717',       # 30 February
                    '29005150534717',       # governorate 05 does not exist
                    '33001012134717',       # born in 2030
                    '20005152134717'):      # older than 110
            with self.subTest(bad=bad):
                self.assertIsNone(parse_national_id(bad, TODAY))


class PartlySureNumbers(unittest.TestCase):
    def test_all_sure(self):
        self.assertEqual(national_id_from_options(list(MAN), TODAY),
                         {'nationalId': MAN, 'birthDate': '1990-05-15', 'gender': 'male'})

    def test_unsure_century_settled_by_the_date(self):
        options = list(MAN)
        options[0] = '23'                    # 3 would mean born in 2090
        self.assertEqual(national_id_from_options(options, TODAY), {'birthDate': '1990-05-15', 'gender': 'male'})

    def test_unsure_serial_keeps_birth_and_gender(self):
        options = list(MAN)
        options[9] = '38'
        self.assertEqual(national_id_from_options(options, TODAY), {'birthDate': '1990-05-15', 'gender': 'male'})

    def test_unsure_gender_digit(self):
        options = list(MAN)
        options[12] = '12'                   # odd or even: gender unknown
        self.assertEqual(national_id_from_options(options, TODAY), {'birthDate': '1990-05-15'})
        options[12] = '13'                   # odd either way
        self.assertEqual(national_id_from_options(options, TODAY)['gender'], 'male')

    def test_unsure_birth_digit_with_two_valid_dates(self):
        options = list(MAN)
        options[6] = '56'                    # 15th or 16th of May
        self.assertNotIn('birthDate', national_id_from_options(options, TODAY))

    def test_not_an_id(self):
        self.assertEqual(national_id_from_options(list('12345678901234'), TODAY), {})
        self.assertEqual(national_id_from_options(list('2900515133471'), TODAY), {})


class DigitReader(unittest.TestCase):
    def test_reads_a_card_number(self):
        for case in ('card_noto', 'card_serif'):
            with self.subTest(case=case):
                card = read_national_id(image(case), CASES[case]['lines'])
                self.assertEqual(card['nationalId'], CASES[case]['nationalId'])

    def test_soft_photo_never_wrong(self):
        card = read_national_id(image('card_soft'), CASES['card_soft']['lines']) or {}
        truth = parse_national_id(CASES['card_soft']['nationalId'])
        self.assertTrue(card)
        for key, value in card.items():
            self.assertEqual(value, truth[key], key)

    def test_text_is_not_a_number(self):
        name = CASES['card_noto']['lines'][0]['box']
        self.assertIsNone(digits.read_digit_options(image('card_noto'), name))


class ReadingOrder(unittest.TestCase):
    def test_turns_reversed_lines(self):
        real = ['ناكسلاو ةحصلا ةرازو', 'يعيبطلا جالعلا ةنهم ةلوازم صيخرت']
        self.assertEqual(logical_lines(real), ['وزارة الصحة والسكان', 'ترخيص مزاولة مهنة العلاج الطبيعي'])

    def test_keeps_forward_lines(self):
        self.assertEqual(logical_lines(['وزارة الصحة والسكان']), ['وزارة الصحة والسكان'])


class DocumentFields(unittest.TestCase):
    def test_number_and_expiry_from_the_photo(self):
        # The OCR text of these lines is the model's real, broken reading ("5437" for ٧٣٦٤٥).
        self.assertEqual(image_document_fields(image('document'), CASES['document']['lines'], TODAY),
                         {'documentNumber': '73645', 'expiresAt': '2028-02-11'})

    def test_no_labels_no_fields(self):
        lines = [{**line, 'text': 'ةداهشلا هذه'} for line in CASES['document']['lines']]
        self.assertEqual(image_document_fields(image('document'), lines, TODAY), {})


class OCR:
    def __init__(self, lines):
        self.lines = lines

    def predict(self, image):
        return [{'rec_texts': [line['text'] for line in self.lines], 'rec_scores': [0.9] * len(self.lines),
                 'rec_boxes': [line['box'] for line in self.lines]}]


def b64(case):
    return base64.b64encode((FIXTURES / CASES[case]['image']).read_bytes()).decode()


class ServiceFields(unittest.TestCase):
    def setUp(self):
        self.env = patch.dict(os.environ, {'VERIFICATION_AI_SECRET': 'a' * 40, 'AI_DOCUMENT_ENABLED': 'true',
                                           'AI_OCR_ENABLED': 'true'})
        self.env.start()
        self.clean = patch('image_checks.document_issues', return_value=[])
        self.clean.start()
        self.payload = {'image': b64('card_noto'), 'mimeType': 'image/png', 'fullName': '',
                        'candidates': [{'key': 'national_id_front', 'labels': ['National ID front', 'وش بطاقة الرقم القومي']}]}

    def tearDown(self):
        self.clean.stop()
        self.env.stop()

    def test_card_fields_only_when_asked(self):
        with patch('document_intelligence.ocr_model', return_value=OCR(CASES['card_noto']['lines'])):
            plain = analyze_advisory(self.payload)
            asked = analyze_advisory({**self.payload, 'extract': 'national_id'})
        self.assertNotIn('fields', plain)
        self.assertEqual(asked['fields'], {'nationalId': MAN, 'birthDate': '1990-05-15', 'gender': 'male'})
        self.assertNotIn('دمحم', json.dumps(asked, ensure_ascii=False))

    def test_no_fields_from_a_bad_photo(self):
        with patch('image_checks.document_issues', return_value=['blurry']), \
             patch('document_intelligence.ocr_model', return_value=OCR(CASES['card_noto']['lines'])):
            self.assertNotIn('fields', analyze_advisory({**self.payload, 'extract': 'national_id'}))

    def test_provider_document_fields(self):
        payload = {'image': b64('document'), 'extract': 'document',
                   'candidates': [{'key': 'syndicate_card', 'labels': ['Nursing syndicate card', 'كارنيه نقابة التمريض']}]}
        with patch('document_intelligence.ocr_model', return_value=OCR(CASES['document']['lines'])):
            result = analyze_document(payload)
        self.assertEqual(result['fields'], {'documentNumber': '73645', 'expiresAt': '2028-02-11'})

    def test_http_rejects_unknown_extract(self):
        with TestClient(app) as client:
            response = client.post('/v1/document-advisory', headers={'Authorization': 'Bearer ' + 'a' * 40},
                                   json={**self.payload, 'extract': 'everything'})
        self.assertEqual(response.status_code, 400)


if __name__ == '__main__':
    unittest.main()

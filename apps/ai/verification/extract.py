"""Structured fields from OCR lines: Egyptian national ID, document number and expiry date.

Only values that pass strict checks are returned; anything unsure is left out so a person enters
or checks it. Nothing here is logged.
"""
import re
import unicodedata
from datetime import date

# Egyptian national ID: C YYMMDD GG SSSS K (century 2=1900s 3=2000s, governorate of birth registration,
# sequence whose last digit is odd for men and even for women, check digit).
GOVERNORATES = {
    '01': 'cairo', '02': 'alexandria', '03': 'port_said', '04': 'suez', '11': 'damietta', '12': 'dakahlia',
    '13': 'sharqia', '14': 'qalyubia', '15': 'kafr_el_sheikh', '16': 'gharbia', '17': 'monufia', '18': 'beheira',
    '19': 'ismailia', '21': 'giza', '22': 'beni_suef', '23': 'fayoum', '24': 'minya', '25': 'asyut', '26': 'sohag',
    '27': 'qena', '28': 'aswan', '29': 'luxor', '31': 'red_sea', '32': 'new_valley', '33': 'matrouh',
    '34': 'north_sinai', '35': 'south_sinai', '88': 'abroad',
}


def to_ascii_digits(text):
    return ''.join(str(unicodedata.decimal(c)) if c.isdecimal() else c for c in text)


def parse_national_id(value, today=None):
    """{'nationalId', 'birthDate', 'gender', 'governorate'} for a valid 14-digit number, else None."""
    digits = to_ascii_digits(value)
    if not re.fullmatch(r'[23]\d{13}', digits):
        return None
    today = today or date.today()
    try:
        born = date(1900 + (int(digits[0]) - 2) * 100 + int(digits[1:3]), int(digits[3:5]), int(digits[5:7]))
    except ValueError:
        return None
    if born > today or today.year - born.year > 110 or digits[7:9] not in GOVERNORATES:
        return None
    return {'nationalId': digits, 'birthDate': born.isoformat(),
            'gender': 'male' if int(digits[12]) % 2 else 'female', 'governorate': GOVERNORATES[digits[7:9]]}


def national_id_from_options(options, today=None):
    """What can be known for sure from a 14-digit line whose unsure digits have two options.
    The birth date counts when exactly one reading of digits 1-7 is a valid date, and the gender
    when every reading of digit 13 agrees; the whole number only when every digit is sure.
    Every reading must still be able to make a valid ID, or the line is not an ID at all."""
    from itertools import product
    if not options or len(options) != 14:
        return {}
    unsure = [i for i, o in enumerate(options) if len(o) > 1]
    if len(unsure) > 4:
        return {}
    valid = []
    for combo in product(*options):
        parsed = parse_national_id(''.join(combo), today)
        if parsed:
            valid.append(parsed)
    if not valid:
        return {}
    result = {}
    births = {v['birthDate'] for v in valid}
    if len(births) == 1:
        result['birthDate'] = births.pop()
    genders = {v['gender'] for v in valid}
    if len(genders) == 1:
        result['gender'] = genders.pop()
    if not unsure:
        result['nationalId'] = valid[0]['nationalId']
    return result


def logical_lines(lines):
    """Lines in reading order. PaddleOCR's Arabic model returns lines reversed; a line is turned
    when its words end in "لا" (reversed "ال") more often than they start with "ال"."""
    def votes(line):
        words = line.split()
        return sum(w.startswith('ال') for w in words), sum(w.endswith('لا') for w in words)
    total_forward = total_reversed = 0
    decisions = []
    for line in lines:
        forward, backward = votes(str(line))
        total_forward += forward
        total_reversed += backward
        decisions.append(None if forward == backward else backward > forward)
    page_reversed = total_reversed > total_forward
    return [str(line)[::-1] if (page_reversed if flip is None else flip) else str(line)
            for line, flip in zip(lines, decisions)]


DATE = r'(\d{1,4})\s*[/\-.]\s*(\d{1,2})\s*[/\-.]\s*(\d{1,4})'
EXPIRY_WORDS = ('تاريخ الانتهاء', 'تاريخ انتهاء', 'ينتهي', 'تنتهي', 'صالح حتى', 'صالحة حتى', 'سارية حتى', 'ساري حتى',
                'صلاحية', 'expiry', 'expires', 'valid until', 'valid till', 'exp date')
NUMBER_WORDS = ('رقم القيد', 'رقم الترخيص', 'رقم العضوية', 'رقم الكارنيه', 'رقم التسجيل', 'رقم الشهادة', 'رقم القرار',
                'license no', 'licence no', 'registration no', 'membership no', 'license number', 'registration number')


def _date(text, today):
    """First valid date in text, read forward and backward."""
    for reading in (text, text[::-1]):
        for a, b, c in re.findall(DATE, reading):
            for y, m, d in ((c, b, a), (a, b, c)):  # dd/mm/yyyy or yyyy/mm/dd
                if len(y) != 4:
                    continue
                try:
                    value = date(int(y), int(m), int(d))
                except ValueError:
                    continue
                if today.year - 15 <= value.year <= today.year + 30:
                    return value
    return None


NUMBER = re.compile(r'\d{3,20}(?:/\d{2,4})?')


def _squash(text):
    return re.sub(r'\s+', '', unicodedata.normalize('NFKC', text)).replace('أ', 'ا').replace('إ', 'ا').replace('ى', 'ي')


def _has_label(line, words):
    """Label found even when OCR drops spaces or slips one letter (it often turns "ال" round)."""
    from rules import approx_contains
    flat = _squash(line).casefold()
    return any(approx_contains(_squash(w).casefold(), reading, 1 if len(_squash(w)) < 9 else 2)
               for w in words for reading in (flat, flat[::-1]))  # a line may still be backwards


def image_document_fields(image, read, today=None):
    """{'documentNumber', 'expiresAt'} from a photo. The OCR text only finds the labels: values are
    read with the digit reader, because the model drops and merges Arabic-Indic digits (and gives
    them back as Latin digits, so its digits can never be trusted). Nothing unsure is returned."""
    from digits import read_value_line, read_value_left_of_label
    today = today or date.today()
    boxes = [line for line in read if line.get('box')]
    texts = logical_lines([line['text'] for line in boxes])
    fields = {}

    def value(i, parse, below_too):
        """The value printed left of the label in the same box, else in the nearest box to its left
        on the same row, else (dates only) in the box just under it. The first one that parses."""
        x0, y0, x1, y1 = boxes[i]['box']
        h = y1 - y0
        left = [j for j, other in enumerate(boxes) if j != i and other['box'][2] <= x0 + h
                and abs((other['box'][1] + other['box'][3]) / 2 - (y0 + y1) / 2) < 0.75 * h]
        below = [j for j, other in enumerate(boxes) if 0 < other['box'][1] - y1 < 1.2 * h
                 and min(other['box'][2], x1) - max(other['box'][0], x0) > 0] if below_too else []
        candidates = [read_value_left_of_label(image, boxes[i]['box'])]
        candidates += [read_value_line(image, boxes[j]['box'])
                       for j in sorted(left, key=lambda j: -boxes[j]['box'][2])[:1] + below[:1]]
        for text in candidates:
            parsed = parse(text) if text else None
            if parsed:
                return parsed
        return None

    for i, text in enumerate(texts):
        if 'expiresAt' not in fields and _has_label(text, EXPIRY_WORDS):
            found = value(i, lambda t: _date(t, today), True)
            if found:
                fields['expiresAt'] = found.isoformat()
        elif 'documentNumber' not in fields and _has_label(text, NUMBER_WORDS):
            found = value(i, lambda t: t if NUMBER.fullmatch(t) else None, False)
            if found:
                fields['documentNumber'] = found
    return fields

"""OCR helpers: text lines with score and box, and the national ID number.

Long digit runs are where the Arabic model slips (the zero "٠" is a dot and repeated digits
merge), so the number is read again with the digit reader (digits.py).
"""


def read_lines(image, model):
    """[{'text', 'score', 'box'}] in the order the model returns them (box: x0, y0, x1, y1 or None)."""
    lines = []
    for page in model.predict(image):
        texts = page['rec_texts']
        if not isinstance(texts, (list, tuple)) or any(not isinstance(text, str) for text in texts):
            raise ValueError('Invalid OCR response')
        scores = page.get('rec_scores')
        boxes = page.get('rec_boxes')
        scores = [1.0] * len(texts) if scores is None or len(scores) != len(texts) else scores
        boxes = [None] * len(texts) if boxes is None or len(boxes) != len(texts) else boxes
        for text, score, box in zip(texts, scores, boxes):
            if text.strip():
                lines.append({'text': text, 'score': float(score),
                              'box': None if box is None else [int(v) for v in list(box)[:4]]})
    return lines


def read_national_id(image, lines):
    """What the card's national ID says, as far as it can be read for sure:
    {'nationalId', 'birthDate', 'gender'} (each only when sure), or None.
    Every text line is read again with the digit reader: the OCR model's own digits are never
    used (it drops the dot-shaped zero, merges repeated digits and reverses lines). Two lines
    that disagree make the card unread."""
    from digits import read_digit_options
    from extract import national_id_from_options
    found = []
    for line in lines:
        if line['box']:
            result = national_id_from_options(read_digit_options(image, line['box']))
            if result:
                found.append(result)
    merged = {}
    for result in found:
        for key, value in result.items():
            if merged.get(key, value) != value:
                return None
            merged[key] = value
    return merged or None

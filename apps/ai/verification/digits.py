"""Reader for printed Arabic-Indic digits (٠١٢٣٤٥٦٧٨٩ and "/").

The general Arabic OCR model misreads long digit runs: it drops the dot-shaped zero and merges
repeated digits, so a 14-digit national ID comes back as 8-11 digits. Printed digits are separate
shapes, so each one is cut out and matched against templates drawn from several fonts
(digit_templates.npz, made by tools/build_digit_templates.py). A digit that does not clearly match
one template class makes the whole number unread; it is never guessed.
"""
from functools import lru_cache
from pathlib import Path

import cv2
import numpy as np

TEMPLATES = Path(__file__).with_name('digit_templates.npz')
CLASSES = '0123456789/'
_HOG = cv2.HOGDescriptor((28, 28), (14, 14), (7, 7), (7, 7), 9)
MAX_DISTANCE = 0.62     # farther than this from every template: not a digit
MIN_MARGIN = 1.18       # the next class must be this much farther away


def features(mask, ref_height, baseline_mid):
    """Feature vector for one ink shape (uint8 mask, 255 = ink)."""
    ys, xs = np.nonzero(mask)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    shape = mask[y0:y1, x0:x1]
    h, w = shape.shape
    side = max(h, w) + 4
    square = np.zeros((side, side), np.uint8)
    square[(side - h) // 2:(side - h) // 2 + h, (side - w) // 2:(side - w) // 2 + w] = shape
    small = cv2.resize(square, (28, 28), interpolation=cv2.INTER_AREA)
    hog = _HOG.compute(small).ravel()
    hog = hog / (np.linalg.norm(hog) + 1e-6)
    extra = np.array([min(w / h, 3.0) / 3.0, min(h / ref_height, 1.6) / 1.6,
                      np.clip(((y0 + y1) / 2 - baseline_mid) / ref_height, -1, 1)], np.float32)
    # Strokes crossing the upper rows: ٢ has two, ٣ three; the coarse shape alone mixes them up.
    teeth = np.array([_runs(shape[int(f * h)]) for f in (0.08, 0.16, 0.24, 0.32)], np.float32) / 3.0
    return np.concatenate([hog, extra * 0.8, teeth * 0.5]).astype(np.float32)


def _runs(row):
    ink = row > 0
    return float(min(3, np.count_nonzero(ink[1:] & ~ink[:-1]) + int(ink[0])))


def is_zero(mask, ref_height):
    """The Arabic-Indic zero is a small dot; on a line of digits any such dot is a zero."""
    ys, xs = np.nonzero(mask)
    h, w = ys.max() - ys.min() + 1, xs.max() - xs.min() + 1
    return h <= 0.5 * ref_height and 0.45 <= w / h <= 2.2 and len(ys) >= 0.45 * h * w


def shapes(gray):
    """Ink shapes in a line image, left to right: [(x0, x1, mask)], plus the reference digit height."""
    height = gray.shape[0]
    if height < 10:
        return [], 0, 0
    scale = 96.0 / height
    gray = cv2.resize(gray, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC if scale > 1 else cv2.INTER_AREA)
    gray = cv2.GaussianBlur(gray, (3, 3), 0)
    _, ink = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)
    count, labels, stats, _ = cv2.connectedComponentsWithStats(ink, connectivity=8)
    H = ink.shape[0]
    parts = []
    for i in range(1, count):
        x, y, w, h, area = stats[i]
        if area < 12 or h > 0.95 * H or w > 2.5 * H:
            continue
        if (y == 0 or y + h >= H) and h < 0.5 * H:   # a piece of the line above or below
            continue
        parts.append([x, x + w, y, y + h, [i]])
    if not parts:
        return [], 0, 0
    parts.sort(key=lambda p: p[0])
    merged = []
    for p in parts:  # pieces of one broken stroke overlap a lot from left to right
        if merged:
            q = merged[-1]
            overlap = min(p[1], q[1]) - max(p[0], q[0])
            if overlap > 0.6 * min(p[1] - p[0], q[1] - q[0]):
                q[:4] = [min(p[0], q[0]), max(p[1], q[1]), min(p[2], q[2]), max(p[3], q[3])]
                q[4] += p[4]
                continue
        merged.append(p)
    heights = np.array([p[3] - p[2] for p in merged])
    tall = heights[heights >= 0.5 * heights.max()]
    ref = float(np.median(tall))
    keep = [p for p in merged if (p[3] - p[2]) >= 0.08 * ref and (p[1] - p[0]) * (p[3] - p[2]) >= (0.1 * ref) ** 2]
    mid = float(np.median([(p[2] + p[3]) / 2 for p in keep if (p[3] - p[2]) >= 0.5 * ref])) if keep else 0
    result = []
    for x0, x1, y0, y1, ids in keep:
        mask = np.isin(labels[y0:y1, x0:x1], ids).astype(np.uint8) * 255
        full = np.zeros_like(ink)
        full[y0:y1, x0:x1] = mask
        result.append((x0, x1, full))
    return result, ref, mid


@lru_cache(maxsize=1)
def _templates():
    data = np.load(TEMPLATES)
    return data['features'].astype(np.float32), data['labels'].astype(str)


def classify(vector):
    """(character, ok) for one shape."""
    bank, labels = _templates()
    distances = np.linalg.norm(bank - vector, axis=1)
    best = {}
    for d, label in zip(distances, labels):
        if d < best.get(label, 9e9):
            best[label] = d
    ranked = sorted(best.items(), key=lambda kv: kv[1])
    (char, d1), (second, d2) = ranked[0], ranked[1]
    return char, d1 <= MAX_DISTANCE and d2 >= MIN_MARGIN * d1, second, d1 <= MAX_DISTANCE


def teeth(mask):
    """Most strokes crossing a row near the top: ٣ has three, ٢ two at most (in every font tried)."""
    ys, xs = np.nonzero(mask)
    shape = mask[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    return max(_runs(shape[int(f * shape.shape[0])]) for f in (0.04, 0.08, 0.12, 0.16))


def read_shape(mask, ref, mid):
    """(character, sure, options): options are the characters it can be, most likely first —
    one when sure, two when it is close between two digits, none when it is no digit at all.
    ٢ and ٣ differ only by one small tooth, so for those two the template match and the tooth
    count must agree."""
    if is_zero(mask, ref):
        return '0', True, '0'
    char, sure, second, close = classify(features(mask, ref, mid))
    if close and {char, second} == {'2', '3'}:
        # Blur can merge the teeth of a ٣ but never add one: a third tooth makes it a ٣, while
        # a ٢ also needs the template match to be clear on its own.
        count = teeth(mask)
        sure = count >= 3 if char == '3' else (count <= 2 and sure)
    # ٥ and ٩ are drawn around a hole and no other digit is; a shape that disagrees is not read.
    if (char in '59') != (holes(mask) > 0):
        sure = False
    if sure:
        return char, True, char
    return char, False, (char + second) if close else ''


def holes(mask):
    ys, xs = np.nonzero(mask)
    shape = np.pad(mask[ys.min():ys.max() + 1, xs.min():xs.max() + 1], 2)
    contours, hierarchy = cv2.findContours(shape, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
    if hierarchy is None:
        return 0
    return sum(1 for c, h in zip(contours, hierarchy[0]) if h[3] >= 0 and cv2.contourArea(c) >= 4)


def crop_line(image, box, pad=0.22):
    h, w = image.shape[:2]
    x0, y0, x1, y1 = box
    py, px = int((y1 - y0) * pad), int((y1 - y0) * 0.5)
    crop = image[max(0, y0 - py):min(h, y1 + py), max(0, x0 - px):min(w, x1 + px)]
    return cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY) if crop.ndim == 3 else crop


def read_groups(gray):
    """Runs of shapes split at wide gaps, left to right: [(text or None, x0, x1)].
    A run is None unless every shape in it is a clear digit or slash."""
    items, ref, mid = shapes(gray)
    if not items:
        return []
    groups, current, last_x1 = [], [], None
    for x0, x1, mask in items:
        if last_x1 is not None and x0 - last_x1 > 0.55 * ref:
            groups.append(current)
            current = []
        current.append((x0, x1, mask))
        last_x1 = x1 if last_x1 is None else max(last_x1, x1)
    groups.append(current)
    out = []
    for group in groups:
        text, sure = '', True
        for x0, x1, mask in group:
            pieces = _split_touching(mask, x0, x1, ref)
            for piece in pieces:
                char, ok, _ = read_shape(piece, ref, mid)
                sure = sure and ok
                text += char
        out.append((text if sure else None, group[0][0], max(g[1] for g in group)))
    return out


def _split_touching(mask, x0, x1, ref):
    """Two digits printed so close that they touch come out as one wide shape: cut it at the
    thinnest column near the middle. If either half is not a clear digit the number stays unread."""
    if x1 - x0 <= 1.2 * ref:
        return [mask]
    ink = np.count_nonzero(mask[:, x0:x1], axis=0)
    lo, hi = int((x1 - x0) * 0.3), int((x1 - x0) * 0.7)
    cut = x0 + lo + int(np.argmin(ink[lo:hi]))
    left, right = mask.copy(), mask.copy()
    left[:, cut:] = 0
    right[:, :cut] = 0
    return [part for part in (left, right) if np.count_nonzero(part)]


def read_digit_options(image, box):
    """For a line holding only digits: the options for each digit, left to right (see read_shape),
    or None when some shape is no digit."""
    items, ref, mid = shapes(crop_line(image, box))
    options = []
    for x0, x1, mask in items:
        for piece in _split_touching(mask, x0, x1, ref):
            _, _, choice = read_shape(piece, ref, mid)
            if not choice or not choice.isdigit():
                return None
            options.append(choice)
    return options or None


def read_number_line(image, box):
    """All digits of a line that holds only a number (like the national ID), or None if unsure."""
    groups = read_groups(crop_line(image, box))
    if not groups or any(text is None for text, _, _ in groups):
        return None
    text = ''.join(text for text, _, _ in groups)
    return text if text.isdigit() else None


def read_value_line(image, box):
    """A line holding only a value (digits and "/"), or None if any shape is unsure."""
    groups = read_groups(crop_line(image, box))
    if not groups or any(text is None for text, _, _ in groups):
        return None
    return ''.join(text for text, _, _ in groups)


def read_value_left_of_label(image, box):
    """In an Arabic line "label value", the value is printed to the left: the leftmost run, if sure."""
    groups = read_groups(crop_line(image, box))
    if len(groups) < 2 or groups[0][0] is None or any(text is not None for text, _, _ in groups[1:]):
        return None
    return groups[0][0]

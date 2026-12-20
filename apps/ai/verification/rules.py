"""Advisory checks only. Never persist OCR text, ID numbers or face embeddings."""
import re
import unicodedata
from datetime import date

CHECKS = ('front_quality', 'back_quality', 'selfie_quality', 'face_match', 'anti_spoof', 'ocr', 'name_match', 'birth_match', 'document_authenticity', 'active_liveness')
VALUES = ('pass', 'review', 'unavailable', 'not_checked')


def normalize(value):
    value = unicodedata.normalize('NFKC', value).casefold()
    value = ''.join(c for c in value if not unicodedata.combining(c))
    value = value.translate(str.maketrans('أإآى', 'اااي', 'ـ'))
    return ' '.join(re.findall(r'[^\W_]+', value, re.UNICODE))


def _name_words(value):
    """Words of a name with the spellings OCR and people mix up made equal."""
    value = normalize(value).translate(str.maketrans('ةؤئ', 'هوي'))
    value = re.sub(r'(?<!\w)عبد (?=ال)', 'عبد', value)  # "عبد الله" and "عبدالله"
    return value.split()


def _distance_at_most_one(a, b):
    if abs(len(a) - len(b)) > 1:
        return False
    if len(a) > len(b):
        a, b = b, a
    i = j = edits = 0
    while i < len(a) and j < len(b):
        if a[i] == b[j]:
            i += 1
            j += 1
            continue
        edits += 1
        if edits > 1:
            return False
        if len(a) == len(b):
            i += 1
        j += 1
    return edits + (len(b) - j) + (len(a) - i) <= 1


def _same_word(want, seen):
    # One wrong letter is tolerated only in long words: محمد and محمود are different names.
    return want == seen or (min(len(want), len(seen)) >= 6 and _distance_at_most_one(want, seen))


def name_in_text(full_name, text, max_gap=2):
    """Every part of the name, in order, close together (the name may span two card lines)."""
    want = _name_words(full_name)
    seen = _name_words(text)
    if len(want) < 2:
        return False
    for start in range(len(seen)):
        if not _same_word(want[0], seen[start]):
            continue
        i, ok = start, True
        for word in want[1:]:
            nxt = next((k for k in range(i + 1, min(len(seen), i + 2 + max_gap)) if _same_word(word, seen[k])), None)
            if nxt is None:
                ok = False
                break
            i = nxt
        if ok:
            return True
    # OCR often drops the spaces between names ("محمداحمد علي حسن"): consecutive whole words
    # must then spell the whole name exactly (never a run that starts or ends inside a word).
    joined = ''.join(want)
    if len(joined) < 8:
        return False
    for start in range(len(seen)):
        run = ''
        for word in seen[start:start + len(want)]:
            run += word
            if run == joined:
                return True
            if not joined.startswith(run):
                break
    return False


def approx_contains(needle, haystack, max_edits):
    """True when needle appears in haystack with at most max_edits wrong, missing or extra letters."""
    if not needle:
        return True
    if max_edits == 0:
        return needle in haystack
    previous = [0] * (len(haystack) + 1)  # a match may start anywhere
    for i, letter in enumerate(needle, 1):
        current = [i] + [0] * len(haystack)
        for j, seen in enumerate(haystack, 1):
            current[j] = min(previous[j - 1] + (letter != seen), previous[j] + 1, current[j - 1] + 1)
        previous = current
    return min(previous) <= max_edits


def flipped(lines):
    """PaddleOCR's Arabic model returns every line in reverse character order ("دمحم" for "محمد",
    "٢١" for "١٢"). Reading each line backwards gives the real text; both readings are tried."""
    return [str(line)[::-1] for line in lines]


def both_readings(lines):
    """One text holding the lines as returned and as read backwards (for name and label search)."""
    return ' '.join(lines) + ' | ' + ' '.join(flipped(lines))


def compare_identity(lines, full_name, birth_date):
    results = [_compare_identity(order, full_name, birth_date) for order in (list(lines), flipped(lines))]
    return tuple('pass' if any(r[i] == 'pass' for r in results) else 'review' for i in range(2))


def _compare_identity(lines, full_name, birth_date):
    name_result = 'pass' if name_in_text(full_name, ' '.join(lines)) else 'review'
    # Egyptian national ID encodes century and YYMMDD. This is a format hint, not issuer validation.
    digits = ''.join(str(unicodedata.decimal(c)) if c.isdecimal() else c for c in ' '.join(lines))
    candidates = set(re.findall(r'(?<!\d)[23]\d{13}(?!\d)', digits))
    dates = set()
    for candidate in candidates:
        try:
            dates.add(date(1900 + (int(candidate[0])-2)*100 + int(candidate[1:3]), int(candidate[3:5]), int(candidate[5:7])).isoformat())
        except ValueError:
            continue
    birth_result = 'pass' if len(candidates) == 1 and dates == {birth_date} else 'review'
    return name_result, birth_result


def summarize(checks, back_required=False):
    # Unverified authenticity and active liveness ALWAYS remain manual. No automatic approval.
    expected = ('front_quality', 'selfie_quality', 'face_match', 'anti_spoof', 'ocr', 'name_match', 'birth_match')
    if back_required:
        expected += ('back_quality',)
    if any(checks.get(k) in ('unavailable', 'not_checked', None) for k in expected):
        return 'manual_review'
    if any(checks.get(k) == 'review' for k in expected + ('back_quality',)):
        return 'additional_review'
    return 'prechecks_passed'

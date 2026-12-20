"""Print what the OCR reads from a few self-test samples (synthetic data only), to tune matching.

  docker run --rm --network none -e AI_OCR_ENABLED=true -v "${PWD}/apps/ai/verification/selftest:/app/selftest:ro" tabibi-verification-ai:models python selftest/show_text.py
"""
import base64
import os
import sys
import unicodedata
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
os.environ.setdefault('TF_CPP_MIN_LOG_LEVEL', '3')

from engine import image_from_base64, ocr_model  # noqa: E402
from rules import normalize  # noqa: E402

for name in (sys.argv[1:] or ['id0-good-photo', 'id1-good-tight-crop', 'doc0-nursing_license-photo', 'doc1-syndicate_card-photo']):
    image = image_from_base64(base64.b64encode((HERE / 'samples' / f'{name}.jpg').read_bytes()).decode())
    print(f'=== {name}')
    for page in ocr_model().predict(image):
        for text, score in zip(page['rec_texts'], page.get('rec_scores', [])):
            text = str(text)
            first = text[:6]
            codes = ' '.join(f'{ord(c):04X}' for c in first)
            forms = 'PRESENTATION-FORMS' if any(0xFB50 <= ord(c) <= 0xFEFF for c in text) else ''
            print(f'  [{float(score):.2f}] {text}  | normalized: {normalize(text)}  | {codes} {forms}')

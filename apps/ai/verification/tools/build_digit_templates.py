"""Make digit_templates.npz: the shapes digits.py matches against.

Usage: python tools/build_digit_templates.py FONT.ttf [FONT.ttf ...]
Fonts must hold the Arabic-Indic digits; ones that also hold "/" add slash templates.
The file shipped in the repo was made from Amiri, Cairo, DejaVu Sans and FreeMono (all free
licences). Noto Naskh Arabic and FreeSerif were left out on purpose: the self-test samples use
them, so the self-test measures fonts the reader has never seen.
"""
import random
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from fontTools.ttLib import TTFont

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from digits import CLASSES, TEMPLATES, features, shapes  # noqa: E402

AR = '٠١٢٣٤٥٦٧٨٩'
rng = random.Random(11)


def render(font, text, size):
    face = ImageFont.truetype(font, size)
    width = int(face.getlength(text)) + size * 2
    img = Image.new('L', (width, int(size * 2.2)), 255)
    ImageDraw.Draw(img).text((size, int(size * 0.5)), text, font=face, fill=0)
    return img


def variants(img):
    yield img
    for _ in range(7):
        v = img.rotate(rng.uniform(-3, 3), resample=Image.BICUBIC, fillcolor=255, expand=True)
        v = v.resize((int(v.width * rng.uniform(0.85, 1.15)), v.height))
        if rng.random() < 0.6:
            v = v.filter(ImageFilter.GaussianBlur(rng.uniform(0.4, 1.8)))
        a = np.array(v)
        if rng.random() < 0.3:
            a = cv2.erode(a, np.ones((2, 2), np.uint8)) if rng.random() < 0.5 else cv2.dilate(a, np.ones((2, 2), np.uint8))
        small = cv2.resize(a, None, fx=0.45, fy=0.45, interpolation=cv2.INTER_AREA)  # low resolution camera
        yield Image.fromarray(cv2.resize(small, (a.shape[1], a.shape[0])) if rng.random() < 0.5 else a)


feats, labels = [], []
for font in sys.argv[1:]:
    cmap = TTFont(font, lazy=True).getBestCmap()
    chars = [c for c in AR + '/' if ord(c) in cmap]
    for ch in chars:
        label = CLASSES[AR.index(ch)] if ch in AR else '/'
        for size in (44, 64):
            for v in variants(render(font, '٢' + ch + '٥', size)):
                items, ref, mid = shapes(np.array(v))
                if len(items) == 3:
                    feats.append(features(items[1][2], ref, mid))
                    labels.append(label)
np.savez_compressed(TEMPLATES, features=np.array(feats, np.float16), labels=np.array(labels))
print(len(labels), 'templates;', {c: labels.count(c) for c in CLASSES})

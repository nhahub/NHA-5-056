"""Generator of the self-test samples (synthetic documents, fake people and numbers).

Usage: SAMPLE_FONTS=path/to/fonts python make_samples.py out_folder   (SEED=7 by default)

Every card carries a visible "test sample" mark and no official design elements.
Output: samples/<case>.jpg and samples/labels.json with what a correct check should say.
"""
import json
import math
import os
import random
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

# Fonts (Noto Naskh Arabic and Cairo, OFL; DejaVu Sans, free licence) in a folder given by SAMPLE_FONTS.
FONTS = Path(os.environ.get('SAMPLE_FONTS', 'fonts'))
OUT = Path(sys.argv[1] if len(sys.argv) > 1 else 'samples')
OUT.mkdir(parents=True, exist_ok=True)
rng = random.Random(int(os.environ.get('SEED', '7')))

AR_BOLD = str(FONTS / 'noto-naskh-arabic-arabic-700-normal.ttf')
AR_REG = str(FONTS / 'noto-naskh-arabic-arabic-500-normal.ttf')
CAIRO = str(FONTS / 'cairo-arabic-700-normal.ttf')
VALUE = str(FONTS / 'DejaVuSans.ttf')  # has Arabic-Indic digits and "/", which the Noto subset lacks
AR_DIGITS = str.maketrans('0123456789', '٠١٢٣٤٥٦٧٨٩')

PEOPLE = [
    ('محمد', 'أحمد علي حسن', '1990-05-15', 'سموحة - الإسكندرية'),
    ('سارة', 'محمود عبد الله سالم', '1995-11-02', 'سيدي جابر - الإسكندرية'),
    ('أحمد', 'مصطفى كامل يوسف', '1987-01-23', 'المعادي - القاهرة'),
    ('منى', 'إبراهيم سعيد فرج', '1999-07-30', 'المنصورة - الدقهلية'),
    ('خالد', 'عمر عبد الرحمن نصر', '1992-03-08', 'السويس'),
    ('ياسمين', 'طارق فؤاد زكي', '2001-09-17', 'طنطا - الغربية'),
    ('عمرو', 'حسين شعبان عطية', '1984-12-05', 'الزقازيق - الشرقية'),
    ('نورهان', 'أشرف مجدي رمضان', '1997-04-11', 'العجمي - الإسكندرية'),
]


def national_id(birth):
    y, m, d = birth.split('-')
    century = '2' if y.startswith('19') else '3'
    governorate = rng.choice(['01', '02', '03', '04', '12', '13', '16', '18', '21', '24', '25', '26'])  # real codes
    return century + y[2:] + m + d + governorate + f'{rng.randint(1000, 9999)}' + str(rng.randint(1, 9))


def text_rtl(draw, xy_right, text, font, fill=(25, 25, 30)):
    text = text.replace(' - ', '، ').replace(' / ', ' أو ')
    w = draw.textlength(text, font=font, direction='rtl', language='ar')
    draw.text((xy_right[0] - w, xy_right[1]), text, font=font, fill=fill, direction='rtl', language='ar')


def portrait(size):
    """A neutral silhouette (no real face)."""
    w, h = size
    img = Image.new('RGB', size, (196, 200, 206))
    d = ImageDraw.Draw(img)
    d.ellipse((w * 0.28, h * 0.12, w * 0.72, h * 0.58), fill=(120, 126, 136))
    d.ellipse((w * 0.08, h * 0.62, w * 0.92, h * 1.25), fill=(120, 126, 136))
    return img


def card(person, number):
    first, rest, _birth, area = person
    W, H = 1012, 638
    img = Image.new('RGB', (W, H), (236, 240, 236))
    d = ImageDraw.Draw(img)
    for i in range(0, W + H, 14):  # light background lines
        d.line((i, 0, i - H, H), fill=(226, 232, 228), width=2)
    d.rounded_rectangle((6, 6, W - 7, H - 7), radius=34, outline=(150, 165, 160), width=4)
    img.paste(portrait((250, 310)), (46, 120))
    text_rtl(d, (W - 60, 40), 'بطاقة اختبار - ليست مستندا رسميا', ImageFont.truetype(CAIRO, 26), (150, 60, 60))
    text_rtl(d, (W - 60, 130), first, ImageFont.truetype(AR_BOLD, 56))
    text_rtl(d, (W - 60, 215), rest, ImageFont.truetype(AR_BOLD, 50))
    text_rtl(d, (W - 60, 310), '١٢ شارع النصر', ImageFont.truetype(AR_REG, 40))
    text_rtl(d, (W - 60, 370), area, ImageFont.truetype(AR_REG, 40))
    text_rtl(d, (W - 60, 500), number.translate(AR_DIGITS), ImageFont.truetype(AR_BOLD, 58))
    return img


def certificate(title, person, issuer, number, expiry=None):
    first, rest, _birth, _area = person
    W, H = 1240, 1754  # A4 at 150 dpi
    img = Image.new('RGB', (W, H), (252, 251, 246))
    d = ImageDraw.Draw(img)
    d.rectangle((40, 40, W - 41, H - 41), outline=(120, 110, 80), width=6)
    d.rectangle((62, 62, W - 63, H - 63), outline=(170, 160, 120), width=2)
    text_rtl(d, (W - 120, 120), 'نموذج اختبار - ليس مستندا رسميا', ImageFont.truetype(CAIRO, 30), (150, 60, 60))
    text_rtl(d, (W - 120, 240), issuer, ImageFont.truetype(AR_BOLD, 50))
    t = ImageFont.truetype(AR_BOLD, 78)
    w = d.textlength(title, font=t, direction='rtl', language='ar')
    d.text(((W - w) / 2, 420), title, font=t, fill=(30, 30, 30), direction='rtl', language='ar')
    body = ImageFont.truetype(AR_REG, 44)
    text_rtl(d, (W - 140, 640), 'تشهد الجهة بأن السيد / السيدة', body)
    text_rtl(d, (W - 140, 730), f'{first} {rest}', ImageFont.truetype(AR_BOLD, 56))
    text_rtl(d, (W - 140, 840), 'قد استوفى جميع الشروط المطلوبة لمزاولة المهنة', body)
    text_rtl(d, (W - 140, 920), 'وذلك اعتبارا من تاريخ صدور هذه الشهادة', body)
    value = ImageFont.truetype(VALUE, 40)

    def labelled(y, label, text):  # label on the right, value printed to its left
        text_rtl(d, (W - 140, y), label, body)
        left = W - 140 - d.textlength(label, font=body, direction='rtl', language='ar') - 30
        d.text((left - d.textlength(text, font=value), y + 8), text, font=value, fill=(25, 25, 30))

    labelled(1080, 'رقم القيد', number.translate(AR_DIGITS))
    if expiry:  # dd/mm/yyyy, as printed on Egyptian licences and cards
        y, m, dd = expiry.split('-')
        labelled(1170, 'صالح حتى', f'{dd}/{m}/{y}'.translate(AR_DIGITS))
    d.ellipse((140, 1300, 420, 1580), outline=(60, 80, 140), width=6)
    return img


# ---- camera effects (applied to PIL images, return PIL) ----

def desk(size=(1600, 1200), style='plain'):
    base = np.zeros((size[1], size[0], 3), np.uint8)
    if style == 'light':
        base[:] = (205, 208, 210)
    elif style == 'dark':
        base[:] = (40, 38, 36)
    else:
        base[:] = (rng.randint(90, 140), rng.randint(70, 110), rng.randint(45, 80))
    noise = np.random.default_rng(rng.randint(0, 999)).normal(0, 9, (size[1] // 8, size[0] // 8, 1))
    noise = cv2.resize(noise, size)[:, :, None]
    grain = base.astype(np.float32) + noise
    if style == 'wood':
        grain[:] = (60, 95, 140)
        yy = np.arange(size[1])[:, None]
        xx = np.arange(size[0])[None, :]
        rings = np.sin((yy + 18 * np.sin(xx / 90.0)) / 7.0) * 18 + np.random.default_rng(3).normal(0, 6, (size[1], size[0]))
        grain = grain + rings[:, :, None]
    return np.clip(grain, 0, 255).astype(np.uint8)


def photo(doc, fill=0.78, tilt=4.0, persp=0.04, crop=None, style='plain', shift=(0, 0)):
    """Place the document on a desk with a small tilt/perspective, like a phone photo."""
    bg = desk((1600, 1200) if doc.width >= doc.height else (1200, 1600), style)
    H, W = bg.shape[:2]
    src = np.array(doc)[:, :, ::-1]
    scale = fill * min(W / doc.width, H / doc.height)
    w, h = doc.width * scale, doc.height * scale
    cx, cy = W / 2 + rng.uniform(-20, 20) + shift[0] * W, H / 2 + rng.uniform(-20, 20) + shift[1] * H
    a = math.radians(rng.uniform(-tilt, tilt))
    pts = []
    for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        x, y = sx * w / 2, sy * h / 2
        x += rng.uniform(-persp, persp) * w
        y += rng.uniform(-persp, persp) * h
        pts.append((cx + x * math.cos(a) - y * math.sin(a), cy + x * math.sin(a) + y * math.cos(a)))
    m = cv2.getPerspectiveTransform(np.float32([[0, 0], [doc.width, 0], [doc.width, doc.height], [0, doc.height]]), np.float32(pts))
    warped = cv2.warpPerspective(src, m, (W, H))
    mask = cv2.warpPerspective(np.full(src.shape[:2], 255, np.uint8), m, (W, H))
    shadow = cv2.GaussianBlur(cv2.dilate(mask, np.ones((25, 25), np.uint8)), (61, 61), 0)
    out = (bg.astype(np.float32) * (1 - 0.35 * shadow[:, :, None] / 255)).astype(np.uint8)
    out[mask > 0] = warped[mask > 0]
    light = np.linspace(1.06, 0.9, W)[None, :, None]  # uneven room light
    out = np.clip(out.astype(np.float32) * light, 0, 255).astype(np.uint8)
    if crop:
        x0, y0, x1, y1 = crop
        out = out[int(y0 * H):int(y1 * H), int(x0 * W):int(x1 * W)]
    return Image.fromarray(out[:, :, ::-1])


def blur(img, r):
    return img.filter(ImageFilter.GaussianBlur(r))


def motion(img, k, angle=0):
    a = np.array(img)
    kernel = np.zeros((k, k), np.float32)
    kernel[k // 2, :] = 1 / k
    if angle:
        rot = cv2.getRotationMatrix2D((k / 2 - 0.5, k / 2 - 0.5), angle, 1.0)
        kernel = cv2.warpAffine(kernel, rot, (k, k))
        kernel /= kernel.sum()
    return Image.fromarray(cv2.filter2D(a, -1, kernel))


def tint(img, rgb=(1.08, 1.0, 0.86)):
    a = np.array(img).astype(np.float32) * np.array(rgb, np.float32)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def exposure(img, gain, bias=0):
    a = np.array(img).astype(np.float32) * gain + bias
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def glare(img, strength=1.0, where=(0.62, 0.42), radius=0.2):
    a = np.array(img).astype(np.float32)
    h, w = a.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    d = np.sqrt(((xx / w) - where[0]) ** 2 + ((yy / h) - where[1]) ** 2)
    spot = np.clip(1 - d / radius, 0, 1) ** 1.5 * 255 * strength
    return Image.fromarray(np.clip(a + spot[:, :, None], 0, 255).astype(np.uint8))


def small(img, width):
    return img.resize((width, int(img.height * width / img.width)), Image.BILINEAR)


def noise(img, sigma):
    a = np.array(img).astype(np.float32) + np.random.default_rng(1).normal(0, sigma, np.array(img).shape)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def save(img, case, labels, **label):
    path = OUT / f"{case}.jpg"
    img.convert('RGB').save(path, quality=label.pop('jpeg', 88))
    labels[case] = label


labels = {}
REQS = [
    ('nursing_license', 'ترخيص مزاولة مهنة التمريض', 'Nursing practice license', 'وزارة الصحة والسكان'),
    ('syndicate_card', 'كارنيه نقابة التمريض', 'Nursing syndicate card', 'نقابة التمريض'),
    ('graduation_certificate', 'شهادة تخرج كلية التمريض', 'Nursing graduation certificate', 'كلية التمريض - جامعة الإسكندرية'),
    ('physio_license', 'ترخيص مزاولة مهنة العلاج الطبيعي', 'Physiotherapy practice license', 'وزارة الصحة والسكان'),
]

for i, person in enumerate(PEOPLE):
    number = national_id(person[2])
    base = dict(kind='id_front', fullName=f'{person[0]} {person[1]}', birthDate=person[2], nationalId=number)
    c = card(person, number)
    save(photo(c), f'id{i}-good-photo', labels, quality='pass', name='pass', birth='pass', **base)
    if i < 4:
        save(c, f'id{i}-good-scan', labels, quality='pass', name='pass', birth='pass', **base)
    variants = [
        ('blur', blur(photo(c), 4.5)),
        ('motion', motion(photo(c), 25)),
        ('dark', exposure(photo(c), 0.22)),
        ('bright', exposure(photo(c), 1.6, 95)),
        ('glare', glare(photo(c), 1.0)),
        ('tiny', small(photo(c), 300)),
        ('cut', photo(c, fill=1.25)),
        ('far', photo(c, fill=0.32)),
    ]
    variants += [
        ('cut-side', photo(c, fill=0.8, shift=(0.22, 0))),
        ('motion-diag', motion(photo(c), 21, 45)),
    ]
    pick = variants if i < 4 else variants[i % 5::5]
    goods = [
        ('good-light-desk', photo(c, style='light')),
        ('good-wood-desk', photo(c, style='wood')),
        ('good-dark-desk', photo(c, style='dark')),
        ('good-mid-distance', photo(c, fill=0.5)),
        ('good-soft-focus', blur(photo(c), 1.0)),
        ('good-indoor-noise', noise(exposure(photo(c), 0.72), 7)),
        ('good-warm-light', tint(photo(c))),
        ('good-tight-crop', c.crop((14, 14, c.width - 14, c.height - 14))),
    ]
    for tag, img in (goods if i < 4 else goods[i % 4::4]):
        save(img, f'id{i}-{tag}', labels, quality='pass', name='pass', birth='pass', **base)
    for tag, img in pick:
        save(img, f'id{i}-{tag}', labels, quality='review', problem=tag, **base)
    # Right card, wrong person typed in the form
    other = PEOPLE[(i + 3) % len(PEOPLE)]
    save(photo(c), f'id{i}-other-name', labels, quality='pass', name='review', birth='review',
         kind='id_front', fullName=f'{other[0]} {other[1]}', birthDate=other[2], problem='name_mismatch')

    req = REQS[i % len(REQS)]
    doc_number = str(rng.randint(10000, 99999))
    expiry = None if req[0] == 'graduation_certificate' else f'{2027 + i % 4}-{1 + i % 12:02d}-{10 + i:02d}'
    cert = certificate(req[1], person, req[3], doc_number, expiry)
    cbase = dict(kind='document', fullName=f'{person[0]} {person[1]}', expectKey=req[0], documentNumber=doc_number,
                 **({'expiresAt': expiry} if expiry else {}))
    save(photo(cert, fill=0.86, tilt=3), f'doc{i}-{req[0]}-photo', labels, quality='pass', name='pass', **cbase)
    save(cert, f'doc{i}-{req[0]}-scan', labels, quality='pass', name='pass', **cbase)
    save(photo(cert, fill=0.86, style='light'), f'doc{i}-{req[0]}-light-desk', labels, quality='pass', name='pass', **cbase)
    if i < 4:
        save(blur(photo(cert, fill=0.86), 5), f'doc{i}-{req[0]}-blur', labels, quality='review', problem='blur', **cbase)
        save(glare(photo(cert, fill=0.86), 1.0, (0.5, 0.35), 0.22), f'doc{i}-{req[0]}-glare', labels, quality='review', problem='glare', **cbase)
    wrong = REQS[(i + 1) % len(REQS)]
    save(photo(certificate(wrong[1], person, wrong[3], str(rng.randint(10000, 99999))), fill=0.86), f'doc{i}-wrong-type', labels,
         quality='pass', name='pass', kind='document', fullName=f'{person[0]} {person[1]}', expectKey=wrong[0], uploadedFor=req[0], problem='wrong_document')

# Not a document at all
for j in range(3):
    img = Image.fromarray(desk((1600, 1200))[:, :, ::-1])
    d = ImageDraw.Draw(img)
    d.ellipse((500 + j * 40, 300, 1100, 900), fill=(200 - j * 30, 170, 120))
    save(img, f'notdoc{j}', labels, kind='id_front', quality='review', problem='not_a_document', fullName='محمد أحمد علي حسن', birthDate='1990-05-15')

(OUT / 'labels.json').write_text(json.dumps({'requirements': [dict(key=k, labels=[ar, en]) for k, ar, en, _ in REQS], 'cases': labels}, ensure_ascii=False, indent=1))
print(len(labels), 'samples in', OUT)

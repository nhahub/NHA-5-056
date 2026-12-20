"""Explainable photo checks for documents and selfies (OpenCV only, no model weights).

Each check returns reason codes that the apps can show before upload, so the person can retake
the photo themselves. Only clear, fixable problems are reported; anything uncertain is left to
staff review. Nothing is read from the document and nothing personal is returned.

Reason codes:
  too_small     the image resolution is too low to read
  too_dark      underexposed
  too_bright    overexposed, the writing is washed out
  blurry        not sharp: out of focus or the phone moved
  glare         a light reflection hides part of the document
  too_far       the document is small in the frame
  cut_off       part of the document is outside the frame
  no_face       no face found (selfie)
  many_faces    more than one face (selfie)
  face_small    the face is too far from the camera (selfie)
"""
import cv2
import numpy as np

DOC_REASONS = ('too_small', 'too_dark', 'too_bright', 'blurry', 'glare', 'too_far', 'cut_off')
SELFIE_REASONS = ('too_small', 'too_dark', 'too_bright', 'blurry', 'no_face', 'many_faces', 'face_small')

WORK = 1000  # long side used for the analysis


def _work(img):
    h, w = img.shape[:2]
    scale = WORK / max(h, w)
    if scale < 1:
        img = cv2.resize(img, (max(1, round(w * scale)), max(1, round(h * scale))), interpolation=cv2.INTER_AREA)
    return img, cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)


def _ring(shape, frac):
    h, w = shape
    t = max(2, int(min(h, w) * frac))
    ring = np.zeros((h, w), bool)
    ring[:t] = ring[-t:] = True
    ring[:, :t] = ring[:, -t:] = True
    return ring


def locate_document(small):
    """Separate the document from the surface it lies on, using the colour seen at the image edge.

    Returns a dict with mode 'photo' (surface visible around the document), 'fills_frame'
    (a scan or a close-up: the image edge is the document itself) or 'unknown' (not sure);
    for photos also the document mask, its share of the image and how much of the edge it touches.
    """
    h, w = small.shape[:2]
    lab = cv2.cvtColor(cv2.GaussianBlur(small, (9, 9), 0), cv2.COLOR_BGR2LAB).astype(np.float32)
    outer = _ring((h, w), 0.03)
    lightness = lab[:, :, 0]
    chroma = np.hypot(lab[:, :, 1] - 128, lab[:, :, 2] - 128)
    paper_like = (lightness >= np.percentile(lightness, 90) - 28) & (chroma < 14)
    if float(paper_like[outer].mean()) >= 0.6:
        return {'mode': 'fills_frame'}
    bg = np.median(lab[outer], axis=0)
    dist = np.linalg.norm(lab - bg, axis=2)
    spread = float(np.percentile(dist[outer], 70))
    near = (dist < max(16.0, 2.2 * spread)).astype(np.uint8)
    near = cv2.morphologyEx(near, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    count, labels = cv2.connectedComponents(near, connectivity=4)
    edge_labels = np.unique(labels[outer & (near > 0)])
    background = np.isin(labels, edge_labels[edge_labels > 0])
    if float(background[outer].mean()) < 0.45:
        return {'mode': 'unknown'}
    doc = (~background).astype(np.uint8)
    doc = cv2.morphologyEx(doc, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
    count, labels, stats, _ = cv2.connectedComponentsWithStats(doc, 8)
    if count < 2:
        return {'mode': 'unknown'}
    i = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    mask = (labels == i).astype(np.uint8)
    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    contour = max(contours, key=cv2.contourArea)
    area = float(cv2.contourArea(contour))
    (_, (rw, rh), _) = cv2.minAreaRect(contour)
    hull = cv2.contourArea(cv2.convexHull(contour))
    rectangular = area / max(rw * rh, 1.0) > 0.8 and area / max(hull, 1.0) > 0.88
    # Cards and pages are not thin strips (ID card 1.59, A4 1.41).
    rectangular = rectangular and max(rw, rh) / max(min(rw, rh), 1.0) <= 2.6
    edge = _ring((h, w), 0.006)
    return {
        'mode': 'photo' if rectangular and area > 0.02 * h * w else 'unknown',
        'mask': mask,
        'fraction': area / (h * w),
        'touch': float(mask[edge].mean()),
        'long_side': max(rw, rh),
    }


def _ink_at_edges(gray):
    """Close-ups: writing that runs into the image edge means part of the document is outside."""
    paper = float(np.percentile(gray, 90))
    ink = gray < paper - 75
    h, w = gray.shape
    s = max(3, int(min(h, w) * 0.015))
    sides = (ink[:s, :].any(axis=0), ink[-s:, :].any(axis=0), ink[:, :s].any(axis=1), ink[:, -s:].any(axis=1))
    for covered in sides:
        share = float(covered.mean())
        # A line along the whole side is the document's own edge, not cut writing.
        if 0.04 < share < 0.75:
            return True
    return False


def _sharpness(gray):
    return float(cv2.Laplacian(gray, cv2.CV_64F).var())


def _blur_scores(gray):
    """Re-blur test (Crété-Roffet): how much edges still change when the image is blurred again.

    Sharp photos lose a lot of edge strength (score near 0.1-0.3); blurred photos barely change
    (0.45 and up). Returns (worst axis, best axis). Focus blur and shake are reported together:
    layout lines make the two axes differ anyway, and the fix for the person is the same.
    """
    f = gray.astype(np.float32)
    scores = []
    for axis, size in ((0, (1, 9)), (1, (9, 1))):
        b = cv2.blur(f, size)
        df = np.abs(np.diff(f, axis=axis))
        db = np.abs(np.diff(b, axis=axis))
        total = float(df.sum())
        kept = float(np.maximum(0, df - db).sum())
        scores.append((total - kept) / max(total, 1e-6))
    return max(scores), min(scores)


def _glare(small, gray, mask):
    """A washed-out reflection on the document that hides what is under it."""
    inside = mask.astype(bool) if mask is not None else np.ones(gray.shape, bool)
    inside = cv2.erode(inside.astype(np.uint8), np.ones((9, 9), np.uint8)).astype(bool)
    doc_area = float(inside.sum())
    if doc_area < 2000:
        return False
    sat = cv2.cvtColor(small, cv2.COLOR_BGR2HSV)[:, :, 1]
    paper = cv2.morphologyEx(gray, cv2.MORPH_CLOSE, np.ones((21, 21), np.uint8))
    typical = float(np.median(paper[inside]))
    white_paper = typical >= 242
    clipped = ((gray >= 250) & (sat <= 30) & inside).astype(np.uint8)
    clipped = cv2.morphologyEx(clipped, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    edges = cv2.Canny(cv2.GaussianBlur(gray, (3, 3), 0), 40, 120) > 0
    depth = cv2.distanceTransform(inside.astype(np.uint8), cv2.DIST_L2, 5)
    deepest = max(float(depth.max()), 1.0)
    ink_level = float(np.percentile(gray[inside], 3))
    count, labels, stats, _ = cv2.connectedComponentsWithStats(clipped, 8)
    for i in range(1, count):
        area = stats[i, cv2.CC_STAT_AREA] / doc_area
        if area < 0.02:
            continue
        blob = labels == i
        ring = cv2.dilate(blob.astype(np.uint8), np.ones((31, 31), np.uint8)).astype(bool) & ~blob & inside
        if ring.sum() < 200:
            continue
        if not white_paper:
            # Glossy card: a blank, burnt-out spot well inside the card, with detail all around it.
            contours, _ = cv2.findContours(blob.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            c = max(contours, key=cv2.contourArea)
            perimeter = cv2.arcLength(c, True)
            round_shape = 4 * np.pi * cv2.contourArea(c) / max(perimeter * perimeter, 1.0) > 0.25
            if (round_shape and float(edges[blob].mean()) < 0.01 and float(edges[ring].mean()) > 0.01
                    and float(np.median(depth[blob])) / deepest > 0.25):
                return True
        else:
            # White paper is bright anyway: look for writing that fades out around the spot.
            ring_ink = float(np.percentile(gray[ring], 3))
            if area > 0.03 and ring_ink - ink_level > 60:
                return True
    return False


def document_issues(img):
    """Reason codes for a photo of an ID card or a paper document (BGR image)."""
    h, w = img.shape[:2]
    issues = []
    if min(h, w) < 320:
        issues.append('too_small')
    small, gray = _work(img)
    found = locate_document(small)
    mask = found['mask'] if found['mode'] == 'photo' else None
    region = gray
    if mask is not None:
        x, y, bw, bh = cv2.boundingRect(mask)
        pad = int(0.08 * min(bw, bh))
        crop = gray[y + pad:y + bh - pad, x + pad:x + bw - pad]
        if crop.size >= 5000:
            region = crop
    ink, paper, mean = float(np.percentile(region, 2)), float(np.percentile(region, 98)), float(region.mean())
    worst, _best = _blur_scores(region)
    if paper < 95 or mean < 55:
        issues.append('too_dark')
    elif worst >= 0.42 or (worst >= 0.27 and _sharpness(region) < 70):
        issues.append('blurry')
    elif ink > 150 and float((region >= 250).mean()) > 0.35:
        issues.append('too_bright')
    elif found['mode'] != 'unknown' and _glare(small, gray, mask):
        issues.append('glare')
    if found['mode'] == 'photo':
        if found['touch'] > 0.05:
            issues.append('cut_off')
        elif 'too_small' not in issues and (found['fraction'] < 0.12 or found['long_side'] * max(h, w) / max(gray.shape) < 600):
            issues.append('too_far')
    elif found['mode'] == 'fills_frame' and _ink_at_edges(gray):
        issues.append('cut_off')
    return issues


_FACE = None


def _face_detector():
    global _FACE
    if _FACE is None:
        _FACE = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')
    return _FACE


def faces(gray):
    found = _face_detector().detectMultiScale(gray, scaleFactor=1.1, minNeighbors=6, minSize=(48, 48))
    return [tuple(int(v) for v in f) for f in found]


def selfie_issues(img):
    """Reason codes for a selfie (BGR image)."""
    h, w = img.shape[:2]
    issues = []
    if min(h, w) < 240:
        issues.append('too_small')
    small, gray = _work(img)
    mean = float(gray.mean())
    if mean < 50:
        issues.append('too_dark')
    elif mean > 225:
        issues.append('too_bright')
    if _sharpness(gray) < 20:
        issues.append('blurry')
    if 'too_dark' not in issues:
        found = faces(cv2.equalizeHist(gray))
        if not found:
            issues.append('no_face')
        else:
            biggest = max(f[2] * f[3] for f in found)
            if len([f for f in found if f[2] * f[3] >= 0.25 * biggest]) > 1:
                issues.append('many_faces')
            elif max(f[2] for f in found) < 0.18 * min(gray.shape):
                issues.append('face_small')
    return issues


def verdict(issues):
    return 'review' if issues else 'pass'

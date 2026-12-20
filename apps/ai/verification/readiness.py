"""Model readiness: load every enabled model once and report ready / failed / off.

Used by GET /ready and at start-up (AI_PRELOAD_MODELS=true). Loading also proves the weights
are on disk: the production container has no internet, so a missing file fails here instead
of in a patient's request. Only states are reported, never error messages.
"""
import os

import numpy as np

from engine import face_model, ocr_model, report_failure


def _face():
    model = face_model()
    from deepface.modules import modeling
    modeling.build_model(task='facial_recognition', model_name='Facenet')
    modeling.build_model(task='face_detector', model_name='opencv')
    modeling.build_model(task='spoofing', model_name='Fasnet')
    blank = np.full((160, 160, 3), 200, np.uint8)
    model.extract_faces(blank, detector_backend='opencv', enforce_detection=False)


def _ocr():
    page = np.full((64, 256, 3), 255, np.uint8)
    for result in ocr_model().predict(page):
        if not isinstance(result['rec_texts'], (list, tuple)):
            raise ValueError('Invalid OCR response')


def model_status():
    status = {}
    for name, flag, load in (('face', 'AI_FACE_ENABLED', _face), ('ocr', 'AI_OCR_ENABLED', _ocr)):
        if os.getenv(flag) != 'true':
            status[name] = 'off'
            continue
        try:
            load()
            status[name] = 'ready'
        except Exception as error:
            report_failure(name + ' model', error)
            status[name] = 'failed'
    status['photo_checks'] = 'ready'
    return status

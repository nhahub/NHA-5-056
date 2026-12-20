"""Fetch the model files at image build time, before the app code is copied in.

It imports nothing from this service on purpose: a code change then does not re-download
~600 MB of weights. prefetch_models.py checks and loads them afterwards.
Keep the model names and options in step with engine.py.
"""
import os

os.environ.setdefault('TF_CPP_MIN_LOG_LEVEL', '3')

# DeepFace makes its weights folder only when the full `deepface.DeepFace` module is imported. This script imports
# just `deepface.modules.modeling`, so the folder must be made here, or the first download fails (FileNotFoundError).
os.makedirs(os.path.join(os.getenv('DEEPFACE_HOME', os.path.expanduser('~')), '.deepface', 'weights'), exist_ok=True)

from deepface.modules import modeling  # noqa: E402
from paddleocr import PaddleOCR  # noqa: E402

for task, name in (('facial_recognition', 'Facenet'), ('face_detector', 'opencv'), ('spoofing', 'Fasnet')):
    modeling.build_model(task=task, model_name=name)
PaddleOCR(lang='ar', use_doc_orientation_classify=False, use_doc_unwarping=False,
          use_textline_orientation=False, device='cpu')
print('model files downloaded')

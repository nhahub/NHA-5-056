"""Download and check every model file at image build time (Dockerfile, INSTALL_MODELS=true).

The running container should not need the internet: weights are fetched here once, checked
against pinned SHA-256 digests where the publisher's files are fixed, and loaded once so a
broken install fails the build instead of a patient's request.
"""
import hashlib
import os
import sys
from pathlib import Path

os.environ.setdefault('TF_CPP_MIN_LOG_LEVEL', '3')

# Fixed upstream files (DeepFace v1.0 release, Silent-Face-Anti-Spoofing repository).
PINNED = {
    'facenet_weights.h5': '90659cc97bfda5999120f95d8e122f4d262cca11715a21e59ba024bcce816d5c',
    '2.7_80x80_MiniFASNetV2.pth': 'a5eb02e1843f19b5386b953cc4c9f011c3f985d0ee2bb9819eea9a142099bec0',
    '4_0_0_80x80_MiniFASNetV1SE.pth': '84ee1d37d96894d5e82de5a57df044ef80a58be2b218b5ed7cdfd875ec2f5990',
}


def sha256(path):
    digest = hashlib.sha256()
    with open(path, 'rb') as stream:
        for block in iter(lambda: stream.read(1 << 20), b''):
            digest.update(block)
    return digest.hexdigest()


def main():
    os.environ['AI_FACE_ENABLED'] = os.environ['AI_OCR_ENABLED'] = 'true'
    from readiness import model_status
    status = model_status()  # downloads on first use, then loads
    weights = Path(os.getenv('DEEPFACE_HOME', str(Path.home()))) / '.deepface' / 'weights'
    problems = [f'{name} is {state}' for name, state in status.items() if state != 'ready']
    for name, expected in PINNED.items():
        path = weights / name
        if not path.is_file():
            problems.append(f'{name} missing')
        elif sha256(path) != expected:
            problems.append(f'{name} has an unexpected checksum')
    for line in problems:
        print('PROBLEM', line)
    print('models:', ', '.join(f'{k}={v}' for k, v in sorted(status.items())))
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())

"""Local-only real AI HTTP server for synthetic integration fixtures; never loads face/OCR weights."""
import os
import socket
import sys
from pathlib import Path
from PIL import Image, ImageDraw
import uvicorn

root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root / 'apps/ai/verification'))
# Deliberately override inherited flags; the runner supplies an ephemeral secret.
os.environ.update(AI_FACE_ENABLED='false', AI_OCR_ENABLED='false',
                  AI_DOCUMENT_ENABLED='true', AI_PDF_TEXT_ENABLED='true',
                  AI_INFERENCE_DEADLINE_SECONDS='0')
from main import app


def fixtures(folder):
    folder = Path(folder)
    for name, width in [('front', 12), ('back', 18), ('selfie', 24)]:
        image = Image.new('RGB', (480, 320), 'white')
        draw = ImageDraw.Draw(image)
        for x in range(0, 480, width * 2):
            draw.rectangle((x, 0, x + width - 1, 319), fill='black')
        image.save(folder / (name + '.png'))
    Image.new('RGB', (480, 320), 'white').save(folder / 'blur.png')
    # Synthetic text-only PDF; no personal data, credentials or authentic document.
    stream = b'BT /F1 12 Tf 20 100 Td (Practice license Synthetic Test) Tj ET'
    objects = [b'<< /Type /Catalog /Pages 2 0 R >>',
               b'<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
               b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 300] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
               b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
               b'<< /Length ' + str(len(stream)).encode() + b' >>\nstream\n' + stream + b'\nendstream']
    raw = bytearray(b'%PDF-1.4\n'); offsets = []
    for i, obj in enumerate(objects, 1):
        offsets.append(len(raw)); raw.extend(f'{i} 0 obj\n'.encode() + obj + b'\nendobj\n')
    xref = len(raw); raw.extend(b'xref\n0 6\n0000000000 65535 f \n')
    for off in offsets:
        raw.extend(f'{off:010d} 00000 n \n'.encode())
    raw.extend(f'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n'.encode())
    (folder / 'synthetic.pdf').write_bytes(raw)


if __name__ == '__main__':
    fixtures(sys.argv[1])
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(('127.0.0.1', 0))
        sock.listen(128)
        print(f'PORT={sock.getsockname()[1]}', flush=True)
        uvicorn.Server(uvicorn.Config(app, log_level='warning', access_log=False)).run(sockets=[sock])

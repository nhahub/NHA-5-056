"""Bounded, isolated Linux PDF rasterizer. Emits only transient JPEG frames."""
import io
from contextlib import closing
import math
import struct
import sys

MAX_INPUT = 5 * 1024 * 1024
MAX_PAGE_BYTES = 2 * 1024 * 1024
MAX_PAGES = 5
MAX_SIDE = 1800


def main():
    import resource
    resource.setrlimit(resource.RLIMIT_AS, (768 * 1024 * 1024,) * 2)
    resource.setrlimit(resource.RLIMIT_CPU, (12, 12))
    import pypdfium2 as pdfium
    raw = sys.stdin.buffer.read(MAX_INPUT + 1)
    if len(raw) > MAX_INPUT or not raw.startswith(b'%PDF-'):
        raise ValueError('Invalid PDF')
    # Reject encrypted documents (including those with an empty password) consistently
    # with the existing text adapter. No persistent files or network access.
    from pypdf import PdfReader
    reader = PdfReader(io.BytesIO(raw), strict=True)
    if reader.is_encrypted or not 1 <= len(reader.pages) <= MAX_PAGES:
        raise ValueError('Unsupported PDF')
    with pdfium.PdfDocument(raw) as doc:
        if len(doc) != len(reader.pages):
            raise ValueError('Inconsistent page count')
        frames = []
        for index in range(len(doc)):
            with closing(doc[index]) as page:
                w, h = page.get_size()
                if not all(math.isfinite(v) and 1 <= v <= 14400 for v in (w, h)):
                    raise ValueError('Unsupported page size')
                scale = min(3, (MAX_SIDE - 1) / max(w, h))
                with closing(page.render(scale=scale)) as bitmap:
                    image = bitmap.to_pil().convert('RGB')
                    if max(image.size) > MAX_SIDE:
                        raise ValueError('Oversized render')
                    stream = io.BytesIO()
                    image.save(stream, format='JPEG', quality=90)
                    frame = stream.getvalue()
                    if not 0 < len(frame) <= MAX_PAGE_BYTES:
                        raise ValueError('Oversized frame')
                    frames.append(frame)
        # Frame all pages before writing, so partial failures cannot look successful.
        out = sys.stdout.buffer
        out.write(struct.pack('!I', len(frames)))
        for frame in frames:
            out.write(struct.pack('!I', len(frame)))
            out.write(frame)


if __name__ == '__main__':
    try:
        main()
    except Exception:
        sys.exit(1)

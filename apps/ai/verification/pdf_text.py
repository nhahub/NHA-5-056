"""Linux-only resource-limited text extraction. No scanned PDF OCR or authenticity checks."""
import io
import sys


def main():
    import resource
    resource.setrlimit(resource.RLIMIT_AS, (768*1024*1024, 768*1024*1024))
    resource.setrlimit(resource.RLIMIT_CPU, (8, 8))
    from pypdf import PdfReader
    raw = sys.stdin.buffer.read(5*1024*1024+1)
    if len(raw) > 5*1024*1024 or not raw.startswith(b'%PDF-'):
        raise ValueError('Invalid PDF')
    reader = PdfReader(io.BytesIO(raw), strict=True)
    if reader.is_encrypted or not 1 <= len(reader.pages) <= 5:
        raise ValueError('Unsupported PDF')
    text = '\n'.join((page.extract_text() or '')[:6000] for page in reader.pages)
    sys.stdout.buffer.write(text[:30000].encode('utf-8'))


if __name__ == '__main__':
    try:
        main()
    except Exception:
        sys.exit(1)

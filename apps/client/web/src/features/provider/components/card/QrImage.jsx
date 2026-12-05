/**
 * QR to the public profile, served as a tiny cached SVG by /api/qr (no QR library in the browser bundle).
 * Lazy: it sits on the back of the badge, so it loads only when it could be seen.
 */
export function QrImage({ path, alt }) {
  if (!path) return null;
  return (
    // An SVG from our own route: next/image adds nothing here.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/api/qr?path=${encodeURIComponent(path)}`}
      alt={alt}
      width={160}
      height={160}
      loading="lazy"
      decoding="async"
      draggable={false}
      className="pb-qr"
    />
  );
}

'use client';

import { useState } from 'react';
import Image from 'next/image';

const UNSPLASH = 'https://images.unsplash.com/';

/** Unsplash resizes and crops on its CDN (around faces), so Next only picks the width. */
function unsplashLoader({ src, width, quality }) {
  const url = new URL(src);
  url.searchParams.set('w', String(width));
  url.searchParams.set('q', String(quality ?? 70));
  return url.href;
}

/** Decorative photo that fills its tile; the tile's color shows while it loads or if it fails. */
export function MosaicPhoto({ photo, sizes, eager = false }) {
  const [failed, setFailed] = useState(false);
  if (!photo?.src || failed) return null;
  const remote = photo.src.startsWith(UNSPLASH);

  return (
    <Image
      src={photo.src}
      alt=""
      fill
      sizes={sizes}
      loading={eager ? 'eager' : undefined}
      loader={remote ? unsplashLoader : undefined}
      onError={() => setFailed(true)}
      className="auth-photo object-cover"
    />
  );
}

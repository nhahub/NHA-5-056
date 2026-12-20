'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';

export function LandingImage({ src, alt, sizes, className = '', priority = false }) {
  const [failed, setFailed] = useState(false);
  const imageRef = useRef(null);

  useEffect(() => {
    const image = imageRef.current;
    if (image?.complete && image.naturalWidth === 0) setFailed(true);
  }, []);

  if (failed) {
    return (
      <span
        className={`tg-image-fallback ${className}`}
        role={alt ? 'img' : undefined}
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : true}
      />
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      unoptimized
      priority={priority}
      ref={imageRef}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

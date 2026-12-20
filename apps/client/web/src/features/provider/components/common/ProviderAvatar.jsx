'use client';

import { useState } from 'react';
import Image from 'next/image';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { initials } from '../../lib/format';
import { canOptimizePhoto, photoSrc } from '../../lib/photo';

/** Round photo, or initials on the brand tint. Decorative when the name is shown next to it. */
export function ProviderAvatar({ name, photoUrl, size = 40, className, priority = false }) {
  const src = photoSrc(photoUrl);
  const [failedSrc, setFailedSrc] = useState(null);

  return (
    <span
      aria-hidden="true"
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold',
        tokens.fillBrandSoft,
        tokens.textBrand,
        className,
      )}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}
    >
      {src && failedSrc !== src ? (
        <Image
          src={src}
          alt=""
          fill
          sizes={`${size}px`}
          unoptimized={!canOptimizePhoto(src)}
          preload={priority}
          onError={() => setFailedSrc(src)}
          className="object-cover"
        />
      ) : (
        initials(name)
      )}
    </span>
  );
}

'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils/cn';
import { getSwirlDataUrl } from '../../lib/swirl';
import s from './Orb.styles';

/** The assistant's small round avatar: the brand swirl on the dark visor color. CSS animation only. */
export function Orb({ size = 40, spinning = false, className }) {
  const [url] = useState(() => getSwirlDataUrl());
  return (
    <span className={cn(s.orb, className)} style={{ width: size, height: size }} aria-hidden="true">
      <span className={cn(s.swirl, spinning && s.spin)} style={url ? { backgroundImage: `url(${url})` } : undefined} />
    </span>
  );
}

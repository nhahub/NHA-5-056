'use client';

import { useEffect, useState } from 'react';

/** Builds a geometry once and frees its GPU buffers on unmount. `factory` must not depend on props. */
export function useGeometry(factory) {
  const [geometry] = useState(factory);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return geometry;
}

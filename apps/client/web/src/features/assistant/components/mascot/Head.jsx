'use client';

import { useGeometry } from '../../hooks/useGeometry';
import { getRobotAssets } from '../../lib/assets';
import { buildExtrusion, roundedRectShape, shapeFromOutline } from '../../lib/geometry';
import { HEAD_OUTLINE } from '../../lib/outlines';
import { Face } from './Face';

const SHELL_DEPTH = 1.3;
const SHELL_BEVEL = 0.16;
const FRONT_Z = SHELL_DEPTH / 2 + SHELL_BEVEL;
const VISOR_Y = -0.12;

export function Head(faceRefs) {
  const assets = getRobotAssets();
  const shell = useGeometry(() => buildExtrusion(shapeFromOutline(HEAD_OUTLINE), { depth: SHELL_DEPTH, bevel: SHELL_BEVEL }));
  const visor = useGeometry(() => buildExtrusion(roundedRectShape(2.45, 1.85, 0.55), { depth: 0.04, bevel: 0.03, bevelSegments: 3 }));
  const ear = useGeometry(() => buildExtrusion(roundedRectShape(0.26, 0.74, 0.13), { depth: 0.46, bevel: 0.04, bevelSegments: 3 }));
  return (
    <group>
      <mesh geometry={shell} material={assets.shell} />
      <mesh geometry={ear} material={assets.dark} position={[-1.68, VISOR_Y, 0]} />
      <mesh geometry={ear} material={assets.dark} position={[1.68, VISOR_Y, 0]} />
      <mesh geometry={visor} material={assets.visor} position={[0, VISOR_Y, FRONT_Z + 0.03]} />
      <Face {...faceRefs} position={[0, VISOR_Y, FRONT_Z + 0.1]} />
    </group>
  );
}

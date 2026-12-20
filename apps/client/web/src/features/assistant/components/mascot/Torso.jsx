'use client';

import { useGeometry } from '../../hooks/useGeometry';
import { getRobotAssets } from '../../lib/assets';
import { buildExtrusion, crossShape, shapeFromOutline } from '../../lib/geometry';
import { TORSO_OUTLINE } from '../../lib/outlines';

const DEPTH = 0.7;
const BEVEL = 0.1;

/** The body, with a small medical cross on the chest. */
export function Torso() {
  const assets = getRobotAssets();
  const body = useGeometry(() => buildExtrusion(shapeFromOutline(TORSO_OUTLINE), { depth: DEPTH, bevel: BEVEL }));
  const cross = useGeometry(() => buildExtrusion(crossShape(0.34, 0.11), { depth: 0.04, bevel: 0.015, bevelSegments: 2, curveSegments: 4 }));
  return (
    <group>
      <mesh geometry={body} material={assets.shell} />
      <mesh geometry={cross} material={assets.eye} position={[0, 0.12, DEPTH / 2 + BEVEL + 0.02]} />
    </group>
  );
}

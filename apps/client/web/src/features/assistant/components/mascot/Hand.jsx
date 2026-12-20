'use client';

import * as THREE from 'three';
import { useGeometry } from '../../hooks/useGeometry';
import { getRobotAssets } from '../../lib/assets';

export const HAND_X = 0.97;
export const HAND_Y = -0.5;

/** A floating pill. The group origin is the shoulder, so rotating the group swings the hand. */
export function Hand({ side, groupRef }) {
  const geometry = useGeometry(() => new THREE.CapsuleGeometry(0.165, 0.42, 8, 20));
  return (
    <group ref={groupRef} position={[side === 'left' ? -HAND_X : HAND_X, HAND_Y, 0.02]}>
      <mesh geometry={geometry} material={getRobotAssets().shell} position={[0, 0.38, 0]} />
    </group>
  );
}

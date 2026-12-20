'use client';

import * as THREE from 'three';
import { useGeometry } from '../../hooks/useGeometry';
import { getRobotAssets } from '../../lib/assets';

export const EYE_Y = 0.05;
export const MOUTH_Y = -0.36;

/**
 * The eyes, the mouth and the thinking swirl. The parent's animation loop moves them through the refs it passes in,
 * so React never re-renders per frame.
 */
export function Face({ position, eyesRef, eyeLRef, eyeRRef, mouthRef, smileRef, openRef, swirlRef }) {
  const assets = getRobotAssets();
  const eye = useGeometry(() => new THREE.CircleGeometry(0.25, 48));
  const smileArc = useGeometry(() => new THREE.TorusGeometry(0.15, 0.034, 10, 28, Math.PI));
  const cap = useGeometry(() => new THREE.SphereGeometry(0.034, 12, 12));
  const mouthOpen = useGeometry(() => new THREE.CircleGeometry(0.13, 32));
  const swirlPlane = useGeometry(() => new THREE.PlaneGeometry(1.5, 1.5));

  return (
    <group position={position}>
      <group ref={eyesRef} position={[0, EYE_Y, 0]}>
        <group ref={eyeLRef} position={[-0.62, 0, 0]}>
          <mesh geometry={eye} material={assets.eye} />
        </group>
        <group ref={eyeRRef} position={[0.62, 0, 0]}>
          <mesh geometry={eye} material={assets.eye} />
        </group>
      </group>
      <group ref={mouthRef} position={[0, MOUTH_Y, 0]}>
        <group ref={smileRef}>
          <mesh geometry={smileArc} material={assets.eye} rotation={[0, 0, Math.PI]} />
          <mesh geometry={cap} material={assets.eye} position={[-0.15, 0, 0]} />
          <mesh geometry={cap} material={assets.eye} position={[0.15, 0, 0]} />
        </group>
        <group ref={openRef} position={[0, -0.04, 0]} visible={false}>
          <mesh geometry={mouthOpen} material={assets.eye} />
        </group>
      </group>
      <group ref={swirlRef} visible={false}>
        <mesh geometry={swirlPlane} material={assets.swirl} />
      </group>
    </group>
  );
}

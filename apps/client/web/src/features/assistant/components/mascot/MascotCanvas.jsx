'use client';

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { usePageVisible, useReducedMotion } from '../../hooks/useBrowser';
import { getRobotAssets, retainRobotAssets } from '../../lib/assets';
import { getPalette } from '../../lib/palette';
import { Robot } from './Robot';

/** Soft studio reflections generated on the GPU (no image download). */
function StudioEnvironment() {
  const get = useThree((state) => state.get);
  useEffect(() => {
    const { gl, scene } = get();
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const target = pmrem.fromScene(room, 0.04);
    scene.environment = target.texture;
    scene.environmentIntensity = 0.55;
    // The visor gets the same map faintly: enough to read as glass, never enough to turn silver
    const { visor } = getRobotAssets();
    visor.envMap = target.texture;
    visor.envMapIntensity = 0.16;
    visor.needsUpdate = true;
    room.dispose();
    pmrem.dispose();
    return () => {
      visor.envMap = null;
      scene.environment = null;
      target.dispose();
    };
  }, [get]);
  return null;
}

/**
 * The canvas draws on demand: about 60 fps while something happens (cursor, talking, hover), 30 fps when idle,
 * nothing when the tab is hidden.
 */
function FrameDriver({ tracker, busy, paused }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (paused) return undefined;
    let raf = 0;
    let last = 0;
    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      const active = busy.current || performance.now() - tracker.state.lastMove < 2500;
      if (now - last >= (active ? 15 : 32)) {
        last = now;
        invalidate();
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [paused, invalidate, tracker, busy]);
  return null;
}

function ReadySignal({ onReady }) {
  const fired = useRef(false);
  useFrame(() => {
    if (fired.current) return;
    fired.current = true;
    requestAnimationFrame(onReady);
  });
  return null;
}

export default function MascotCanvas({ mood, hovered, pressed, waveSignal, tracker, onReady, onContextLost }) {
  const reducedMotion = useReducedMotion();
  const pageVisible = usePageVisible();
  const busy = useRef(false);
  const palette = getPalette();

  useEffect(() => {
    busy.current = mood !== 'idle' || hovered || pressed;
  }, [mood, hovered, pressed]);

  useEffect(() => retainRobotAssets(), []);

  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.75]}
      flat
      gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
      camera={{ position: [0, 0, 12.5], fov: 26, near: 1, far: 40 }}
      resize={{ scroll: false }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 0);
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          onContextLost();
        });
      }}
    >
      <ambientLight intensity={0.6} />
      <directionalLight position={[-3.5, 5, 7]} intensity={2.1} />
      <directionalLight position={[4, -1, 5]} intensity={0.45} color={palette.white} />
      <directionalLight position={[3, 3, -5]} intensity={1.1} color={palette.glow} />
      <StudioEnvironment />
      <group position={[0, -0.42, 0]}>
        <Robot mood={mood} hovered={hovered} pressed={pressed} waveSignal={waveSignal} tracker={tracker} reducedMotion={reducedMotion} />
      </group>
      <FrameDriver tracker={tracker} busy={busy} paused={!pageVisible} />
      <ReadySignal onReady={onReady} />
    </Canvas>
  );
}

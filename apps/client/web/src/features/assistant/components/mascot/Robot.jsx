'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { useLatest } from '../../hooks/useBrowser';
import { getRobotAssets } from '../../lib/assets';
import { damp } from '../../lib/math';
import { createSpring, smoothstep, stepSpring } from '../../lib/spring';
import { EYE_Y, MOUTH_Y } from './Face';
import { HAND_Y, Hand } from './Hand';
import { Head } from './Head';
import { Torso } from './Torso';

const HEAD_Y = 0.95;
const BODY_Y = -1.08;
const WAVE_MS = 1900;
const SLEEP_AFTER_MS = 60_000;

function createAnim() {
  const now = performance.now();
  return {
    gaze: { x: 0, y: 0 },
    eyeX: 0,
    eyeY: 0,
    headX: 0,
    headY: 0,
    open: 1,
    think: 0,
    happy: 0,
    talk: 0,
    hover: 0,
    press: createSpring(0),
    hop: createSpring(0),
    blinkStart: -1e9,
    nextBlink: now + 1800,
    waveStart: -1e9,
  };
}

/**
 * The mascot rig. One animation loop reads refs and writes transforms; React never re-renders per frame.
 * waveSignal: increment to make it wave and hop (when a help offer pops up).
 */
export function Robot({ mood, hovered, pressed, waveSignal, tracker, reducedMotion }) {
  const headRef = useRef(null);
  const bodyRef = useRef(null);
  const handL = useRef(null);
  const handR = useRef(null);
  const shadowRef = useRef(null);
  const animRef = useRef(null);
  const eyesRef = useRef(null);
  const eyeLRef = useRef(null);
  const eyeRRef = useRef(null);
  const mouthRef = useRef(null);
  const smileRef = useRef(null);
  const openRef = useRef(null);
  const swirlRef = useRef(null);
  const latest = useLatest({ mood, hovered, pressed, reducedMotion });

  useEffect(() => {
    if (waveSignal === 0 || !animRef.current) return;
    animRef.current.waveStart = performance.now();
    animRef.current.hop.velocity = 2.4;
  }, [waveSignal]);

  useFrame((_, rawDt) => {
    if (!animRef.current) animRef.current = createAnim();
    const a = animRef.current;
    const dt = Math.min(rawDt, 0.05);
    const now = performance.now();
    const t = now / 1000;
    const { mood: currentMood, hovered: isHovered, pressed: isPressed, reducedMotion: reduced } = latest.current;
    const motion = reduced ? 0 : 1;

    const head = headRef.current;
    const body = bodyRef.current;
    const hl = handL.current;
    const hr = handR.current;
    const f = {
      eyes: eyesRef.current,
      eyeL: eyeLRef.current,
      eyeR: eyeRRef.current,
      mouth: mouthRef.current,
      smile: smileRef.current,
      open: openRef.current,
      swirl: swirlRef.current,
    };
    if (!head || !body || !hl || !hr || !f.eyes || !f.eyeL || !f.eyeR || !f.mouth || !f.smile || !f.open || !f.swirl) return;

    // Gaze: the eyes lead, the head follows
    const tracking = tracker.gaze(a.gaze);
    const sleepy = currentMood === 'idle' && !isHovered && now - tracker.state.lastMove > SLEEP_AFTER_MS;
    let tx = 0;
    let ty = 0;
    if (tracking) {
      tx = a.gaze.x;
      ty = a.gaze.y;
    } else if (motion) {
      tx = Math.sin(t * 0.45) * 0.55 + Math.sin(t * 1.13 + 1.3) * 0.12;
      ty = Math.sin(t * 0.37 + 0.8) * 0.22;
    }
    if (currentMood === 'talking') {
      tx *= 0.55;
      ty *= 0.55;
    }
    if (sleepy) {
      tx *= 0.3;
      ty = 0.45;
    }
    a.eyeX = damp(a.eyeX, tx, 14, dt);
    a.eyeY = damp(a.eyeY, ty, 14, dt);
    a.headX = damp(a.headX, tx, 4.5, dt);
    a.headY = damp(a.headY, ty, 4.5, dt);

    a.think = damp(a.think, currentMood === 'thinking' ? 1 : 0, 9, dt);
    a.happy = damp(a.happy, currentMood === 'happy' || isHovered ? 1 : 0, 10, dt);
    a.talk = damp(a.talk, currentMood === 'talking' ? 1 : 0, 12, dt);
    a.hover = damp(a.hover, isHovered ? 1 : 0, 10, dt);
    a.open = damp(a.open, sleepy ? 0.28 : 1 - a.happy * 0.2, 10, dt);

    // Blink at a random cadence, sometimes twice
    if (now >= a.nextBlink) {
      a.blinkStart = now;
      a.nextBlink = now + (Math.random() < 0.2 ? 320 : 2200 + Math.random() * 3200);
    }
    const bt = (now - a.blinkStart) / (sleepy ? 420 : 150);
    const blink = bt >= 1 ? 1 : 1 - Math.sin(bt * Math.PI);

    stepSpring(a.press, isPressed ? 1 : 0, 280, 17, dt);
    stepSpring(a.hop, 0, 150, 9, dt);

    const rot = reduced ? 0.4 : 1;
    head.rotation.set(
      a.headY * 0.3 * rot + (sleepy ? 0.1 : 0) - a.think * 0.06,
      a.headX * 0.58 * rot,
      -a.headX * 0.05 * rot + Math.sin(t * 0.8) * 0.016 * motion + Math.sin(t * 3.1) * 0.02 * a.think * motion
    );
    head.position.y = HEAD_Y + Math.sin(t * 1.7) * 0.07 * motion + a.hop.value * 0.3;
    const sx = 1 + 0.06 * a.press.value + 0.035 * a.hover;
    const sy = 1 - 0.09 * a.press.value + 0.035 * a.hover;
    head.scale.set(sx, sy, sx);

    body.rotation.y = a.headX * 0.2 * rot;
    body.position.y = BODY_Y + Math.sin(t * 1.7 + 0.9) * 0.04 * motion + a.hop.value * 0.12;

    const u = (now - a.waveStart) / WAVE_MS;
    let wave = 0;
    if (motion && u >= 0 && u < 1) {
      const envelope = smoothstep(0, 0.16, u) * (1 - smoothstep(0.8, 1, u));
      wave = envelope * (1 + 0.3 * Math.sin(u * Math.PI * 9));
    }
    const gesture = Math.sin(t * 5.2) * 0.1 * a.talk * motion;
    hr.rotation.z = -wave * 1.05 - gesture + Math.sin(t * 1.7 + 1.2) * 0.05 * motion;
    hr.position.y = HAND_Y + Math.sin(t * 1.7 + 2.0) * 0.04 * motion;
    hl.rotation.z = Math.sin(t * 1.7 + 0.4) * 0.05 * motion + a.hover * 0.12 + gesture;
    hl.position.y = HAND_Y + Math.sin(t * 1.7 + 0.6) * 0.04 * motion;

    const vis = Math.max(1 - a.think, 0.001);
    f.eyes.visible = vis > 0.02;
    f.mouth.visible = vis > 0.02;
    f.eyes.position.set(a.eyeX * 0.27, EYE_Y - a.eyeY * 0.15, 0);
    f.eyes.scale.setScalar(vis);
    const eyeScaleY = Math.max(0.06, a.open * blink);
    f.eyeL.scale.set(1, eyeScaleY, 1);
    f.eyeR.scale.set(1, eyeScaleY, 1);

    f.mouth.position.set(a.eyeX * 0.2, MOUTH_Y - a.eyeY * 0.08, 0);
    f.mouth.scale.setScalar(vis);
    f.smile.visible = a.talk < 0.98;
    f.smile.scale.set(Math.max(0.001, (1 + 0.45 * a.happy) * (1 - a.talk)), Math.max(0.001, (1 + 0.3 * a.happy) * (1 - a.talk)), 1);
    const amp = a.talk * (0.3 + 0.7 * Math.abs(Math.sin(t * 9.5 + Math.sin(t * 2.3) * 2)));
    f.open.visible = a.talk > 0.02;
    f.open.scale.set(1 + 0.25 * amp, Math.max(0.001, amp), 1);

    f.swirl.visible = a.think > 0.02;
    f.swirl.scale.setScalar(Math.max(a.think, 0.001));
    f.swirl.rotation.z -= dt * 3.4 * a.think;

    const shadow = shadowRef.current;
    if (shadow) {
      const s = 1 - (head.position.y - HEAD_Y) * 0.35;
      shadow.scale.set(s, s, 1);
    }
  });

  const assets = getRobotAssets();
  return (
    <group>
      <group ref={bodyRef} position={[0, BODY_Y, 0]}>
        <Torso />
        <Hand side="left" groupRef={handL} />
        <Hand side="right" groupRef={handR} />
      </group>
      <group ref={headRef} position={[0, HEAD_Y, 0]}>
        <Head eyesRef={eyesRef} eyeLRef={eyeLRef} eyeRRef={eyeRRef} mouthRef={mouthRef} smileRef={smileRef} openRef={openRef} swirlRef={swirlRef} />
      </group>
      <mesh ref={shadowRef} position={[0, -2.1, -0.4]} material={assets.shadow}>
        <planeGeometry args={[3.6, 0.9]} />
      </mesh>
    </group>
  );
}

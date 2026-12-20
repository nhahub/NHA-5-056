import * as THREE from 'three';
import { getPalette } from './palette';
import { createSwirlCanvas } from './swirl';

/** Materials and textures are created once and shared by every part of the mascot. */
function shadowCanvas(ink) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 48;
  const ctx = c.getContext('2d');
  ctx.translate(64, 24);
  ctx.scale(1, 0.375);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 64);
  g.addColorStop(0, ink);
  g.addColorStop(1, 'transparent');
  ctx.globalAlpha = 0.4;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 64, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

function texture(canvas) {
  const tex = new THREE.CanvasTexture(canvas ?? document.createElement('canvas'));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

let assets = null;
let holders = 0;
let disposeTimer;

export function getRobotAssets() {
  if (assets) return assets;
  const p = getPalette();
  const swirlTex = texture(createSwirlCanvas(256));
  const shadowTex = texture(shadowCanvas(p.ink));

  const shell = new THREE.MeshPhysicalMaterial({ color: p.shell, roughness: 0.38, clearcoat: 0.55, clearcoatRoughness: 0.3 });
  // A soft gloss only: a mirror-like visor turns silver when the head tilts toward the light and hides the face
  const visor = new THREE.MeshPhysicalMaterial({ color: p.ink, roughness: 0.42, specularIntensity: 0.3, clearcoat: 0.2, clearcoatRoughness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: p.deep, roughness: 0.55 });
  const eye = new THREE.MeshBasicMaterial({ color: p.white, toneMapped: false });
  const swirl = new THREE.MeshBasicMaterial({ map: swirlTex, transparent: true, depthWrite: false, toneMapped: false });
  const shadow = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false });

  assets = {
    shell,
    visor,
    dark,
    eye,
    swirl,
    shadow,
    dispose() {
      [shell, visor, dark, eye, swirl, shadow].forEach((m) => m.dispose());
      swirlTex.dispose();
      shadowTex.dispose();
      assets = null;
    },
  };
  return assets;
}

/**
 * Reference-counted ownership: the canvas keeps the assets while mounted and releases them on unmount. Disposal waits
 * one tick so React StrictMode's mount, unmount, mount cycle reuses them.
 */
export function retainRobotAssets() {
  holders += 1;
  clearTimeout(disposeTimer);
  return () => {
    holders -= 1;
    if (holders > 0) return;
    disposeTimer = setTimeout(() => {
      if (holders === 0) assets?.dispose();
    }, 0);
  };
}

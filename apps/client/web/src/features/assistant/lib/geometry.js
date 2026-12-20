import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

export function shapeFromOutline(cmds) {
  const shape = new THREE.Shape();
  for (const c of cmds) {
    if (c[0] === 'M') shape.moveTo(c[1], c[2]);
    else if (c[0] === 'L') shape.lineTo(c[1], c[2]);
    else if (c[0] === 'C') shape.bezierCurveTo(c[1], c[2], c[3], c[4], c[5], c[6]);
    else shape.closePath();
  }
  return shape;
}

export function roundedRectShape(w, h, r) {
  const x = -w / 2;
  const y = -h / 2;
  const rr = Math.min(r, w / 2, h / 2);
  const s = new THREE.Shape();
  s.moveTo(x + rr, y);
  s.lineTo(x + w - rr, y);
  s.absarc(x + w - rr, y + rr, rr, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - rr);
  s.absarc(x + w - rr, y + h - rr, rr, 0, Math.PI / 2, false);
  s.lineTo(x + rr, y + h);
  s.absarc(x + rr, y + h - rr, rr, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + rr);
  s.absarc(x + rr, y + rr, rr, Math.PI, Math.PI * 1.5, false);
  return s;
}

/** A plus sign (the medical cross on the chest), centred on the origin. */
export function crossShape(size, bar) {
  const a = size / 2;
  const b = bar / 2;
  const s = new THREE.Shape();
  s.moveTo(-b, -a);
  s.lineTo(b, -a);
  s.lineTo(b, -b);
  s.lineTo(a, -b);
  s.lineTo(a, b);
  s.lineTo(b, b);
  s.lineTo(b, a);
  s.lineTo(-b, a);
  s.lineTo(-b, b);
  s.lineTo(-a, b);
  s.lineTo(-a, -b);
  s.lineTo(-b, -b);
  s.closePath();
  return s;
}

/**
 * Extrudes a silhouette into a soft "molded plastic" solid. bevelOffset = -bevel keeps the outer silhouette equal to
 * the 2D outline; creased normals smooth the curves but keep sharp tips crisp.
 */
export function buildExtrusion(shape, { depth, bevel, bevelSegments = 6, curveSegments = 24 }) {
  const raw = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments,
    curveSegments,
    steps: 1,
  });
  raw.translate(0, 0, -depth / 2);
  const smooth = toCreasedNormals(raw, 0.9);
  raw.dispose();
  return smooth;
}

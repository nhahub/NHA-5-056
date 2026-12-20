/**
 * The mascot's silhouettes as small path commands (y-up, head width about 3.3 units). The same data feeds the 3D
 * extrusion (THREE.Shape) and the flat SVG shown while 3D loads, so the two can never drift apart.
 * A command is ['M', x, y] | ['L', x, y] | ['C', x1, y1, x2, y2, x, y] | ['Z'].
 */
export const HEAD_OUTLINE = [
  ['M', -0.9, -1.275],
  ['L', 0.9, -1.275],
  ['C', 1.4, -1.275, 1.65, -1.0, 1.65, -0.5],
  ['L', 1.65, 0.45],
  ['C', 1.65, 0.95, 1.5, 1.3, 1.16, 1.36],
  ['L', 1.12, 1.72],
  ['C', 1.1, 1.8, 1.04, 1.83, 0.96, 1.8],
  ['C', 0.3, 1.62, -0.35, 1.3, -0.8, 1.06],
  ['C', -1.3, 0.85, -1.65, 0.6, -1.65, 0.1],
  ['L', -1.65, -0.5],
  ['C', -1.65, -1.0, -1.4, -1.275, -0.9, -1.275],
  ['Z'],
];

export const TORSO_OUTLINE = [
  ['M', -0.6, -0.5],
  ['L', -0.6, 0.0],
  ['C', -0.6, 0.38, -0.34, 0.52, 0, 0.52],
  ['C', 0.34, 0.52, 0.6, 0.38, 0.6, 0.0],
  ['L', 0.6, -0.5],
  ['L', 0.3, -0.5],
  ['L', 0.3, -0.2],
  ['C', 0.3, -0.02, -0.3, -0.02, -0.3, -0.2],
  ['L', -0.3, -0.5],
  ['Z'],
];

/** SVG path string, mapping (x, y-up) to (ox + x * scale, oy - y * scale). */
export function toSvgPath(cmds, scale, ox, oy) {
  const X = (x) => +(ox + x * scale).toFixed(2);
  const Y = (y) => +(oy - y * scale).toFixed(2);
  return cmds
    .map((c) => {
      if (c[0] === 'M') return `M${X(c[1])} ${Y(c[2])}`;
      if (c[0] === 'L') return `L${X(c[1])} ${Y(c[2])}`;
      if (c[0] === 'C') return `C${X(c[1])} ${Y(c[2])} ${X(c[3])} ${Y(c[4])} ${X(c[5])} ${Y(c[6])}`;
      return 'Z';
    })
    .join('');
}

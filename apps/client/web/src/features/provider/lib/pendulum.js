/**
 * Damped pendulum for the hanging badge (small-angle spring model, angles in degrees).
 * stiffness 55 → one swing ≈ 0.85 s; damping 2.8 → a 12° swing settles in about 3.5 s.
 * It snaps to rest below 0.1° (under a pixel at the badge's bottom), so the loop stops instead of wobbling invisibly.
 */
export const PENDULUM = Object.freeze({ stiffness: 55, damping: 2.8, maxAngle: 30, maxVelocity: 420 });

const REST_ANGLE = 0.1;
const REST_VELOCITY = 1;

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** One semi-implicit Euler step: stable at the 1/30–1/120 s steps of requestAnimationFrame. */
export function stepPendulum({ angle, velocity }, dt, { stiffness, damping } = PENDULUM) {
  const nextVelocity = velocity + (-stiffness * angle - damping * velocity) * dt;
  return { angle: angle + nextVelocity * dt, velocity: nextVelocity };
}

export function isAtRest({ angle, velocity }) {
  return Math.abs(angle) < REST_ANGLE && Math.abs(velocity) < REST_VELOCITY;
}

/**
 * Angle that keeps the grabbed point under the pointer. `length` is the distance from the pivot
 * (top of the strap) to where the badge was grabbed. CSS rotate() is clockwise, so dragging right is negative.
 */
export function angleFromDrag(dx, length) {
  return (-Math.atan2(dx, Math.max(length, 40)) * 180) / Math.PI;
}

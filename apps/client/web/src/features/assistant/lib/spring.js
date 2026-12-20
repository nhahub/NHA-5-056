export const createSpring = (value = 0) => ({ value, velocity: 0 });

/** Semi-implicit Euler spring, stable for dt <= 1/30 at the stiffness values used. */
export function stepSpring(spring, target, stiffness, damping, dt) {
  const accel = stiffness * (target - spring.value) - damping * spring.velocity;
  spring.velocity += accel * dt;
  spring.value += spring.velocity * dt;
}

export const smoothstep = (edge0, edge1, x) => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

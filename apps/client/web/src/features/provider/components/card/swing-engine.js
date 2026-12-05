import { PENDULUM, clamp, isAtRest, stepPendulum } from '../../lib/pendulum';

const MAX_STEP = 1 / 30;

/**
 * Runs the badge's swing outside React: one requestAnimationFrame loop that writes a single CSS variable
 * (--pb-swing) on the swinging element. It sleeps when the badge is at rest, so an idle page does no work.
 */
export function createSwingEngine({ maxAngle = PENDULUM.maxAngle } = {}) {
  let node = null;
  let angle = 0;
  let velocity = 0;
  let frame = 0;
  let last = 0;
  let held = false;
  let reduced = false;

  const write = () => node?.style.setProperty('--pb-swing', `${angle.toFixed(2)}deg`);

  function tick(time) {
    const dt = last ? Math.min(MAX_STEP, (time - last) / 1000) : 1 / 60;
    last = time;
    if (!held) {
      ({ angle, velocity } = stepPendulum({ angle, velocity }, dt));
      if (isAtRest({ angle, velocity })) {
        angle = 0;
        velocity = 0;
        write();
        frame = 0;
        last = 0;
        return;
      }
    }
    write();
    frame = requestAnimationFrame(tick);
  }

  function run() {
    if (reduced || frame || !node) return;
    last = 0;
    frame = requestAnimationFrame(tick);
  }

  function stop() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
  }

  return {
    get angle() {
      return angle;
    },
    attach(element) {
      node = element;
      write();
    },
    setReduced(value) {
      reduced = value;
      if (value) {
        stop();
        angle = 0;
        velocity = 0;
        write();
      }
    },
    /** Start swinging from an angle (the drop-in, or a little bounce after a flip). */
    kick(fromAngle) {
      if (reduced) return;
      angle = clamp(fromAngle, -maxAngle, maxAngle);
      velocity = 0;
      run();
    },
    /** A mouse brushing past the badge. */
    nudge(deltaVelocity) {
      if (reduced || held) return;
      velocity = clamp(velocity + deltaVelocity, -60, 60);
      run();
    },
    hold(nextAngle) {
      if (reduced) return;
      held = true;
      angle = clamp(nextAngle, -maxAngle, maxAngle);
      run();
    },
    release(releaseVelocity) {
      held = false;
      velocity = clamp(releaseVelocity, -PENDULUM.maxVelocity, PENDULUM.maxVelocity);
      run();
    },
    destroy() {
      stop();
      node = null;
    },
  };
}

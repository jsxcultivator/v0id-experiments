// Critically damped spring, solved exactly so it behaves the same at any frame rate.
// Changing the target mid-flight keeps the current velocity.
export function stepSpring(s, target, omega, dt) {
  const d = s.x - target;
  const c = s.v + omega * d;
  const e = Math.exp(-omega * dt);
  s.x = target + (d + c * dt) * e;
  s.v = (s.v - omega * c * dt) * e;
  if (Math.abs(s.x - target) < 0.0004 && Math.abs(s.v) < 0.004) {
    s.x = target;
    s.v = 0;
  }
}
export const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);

// The rally loop. One half is [metres, degrees turned right]; driving it twice turns 360° and lands exactly back at the start.
const HALF = [[100, 0], [60, -45], [40, 0], [120, 90], [40, 0], [60, -45], [90, 0], [114, 180], [76, 0]];
export const ROUTE_END = 2 * HALF.reduce((sum, [length]) => sum + length, 0);
export const U_TURNS_AT = [510, 510 + ROUTE_END / 2];

/** Curvature in radians per metre; positive bends right. */
export function curveAt(d: number) {
  let left = ((d % (ROUTE_END / 2)) + ROUTE_END / 2) % (ROUTE_END / 2);
  for (const [length, degrees] of HALF) {
    if (left < length) return (degrees * Math.PI) / 180 / length;
    left -= length;
  }
  return 0;
}

/** Road centre every metre as x (right), y (forward), heading, 0; index 0 is POSE_START metres. */
export const POSE_START = -60;
export const POSES = (() => {
  const count = ROUTE_END + 300 - POSE_START;
  const data = new Float32Array(count * 4);
  let x = 0, y = POSE_START, heading = 0;
  for (let i = 0; i < count; i++) {
    data.set([x, y, heading], i * 4);
    const turn = curveAt(POSE_START + i + 0.5);
    x += Math.sin(heading + turn / 2);
    y += Math.cos(heading + turn / 2);
    heading += turn;
  }
  return data;
})();
export function poseAt(d: number) {
  const at = Math.min(Math.max(d - POSE_START, 0), POSES.length / 4 - 2), i = Math.floor(at), f = at - i;
  const mix = (k: number) => POSES[i * 4 + k] * (1 - f) + POSES[i * 4 + 4 + k] * f;
  return { x: mix(0), y: mix(1), heading: mix(2) };
}

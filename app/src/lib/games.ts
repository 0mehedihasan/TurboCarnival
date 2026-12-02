/** Shared helpers for the event games: fair draws, marker colours and shading. */

export const PALETTE = ["#c7fa37", "#159eb0", "#ffbf53", "#385b75", "#a9e8e7", "#85b62d"];

const UINT32_RANGE = 2 ** 32;

/** Uniform integer in [0, maxExclusive) with rejection sampling, never Math.random. */
export function randomInt(maxExclusive: number): number {
  if (!Number.isInteger(maxExclusive) || maxExclusive < 1 || maxExclusive > UINT32_RANGE) {
    throw new RangeError(`randomInt needs an integer in [1, 2^32], got ${maxExclusive}`);
  }
  const draw = new Uint32Array(1);
  const limit = UINT32_RANGE - UINT32_RANGE % maxExclusive;
  let value: number;
  do {
    globalThis.crypto.getRandomValues(draw);
    value = draw[0];
  } while (value >= limit);
  return value % maxExclusive;
}

/** Fisher–Yates shuffle using the same fair source. */
export function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** Stable marker colour per position; the last slice never matches the first at the pointer. */
export function colorFor(index: number, total: number, override?: string): string {
  if (override) return override;
  const color = PALETTE[index % PALETTE.length];
  if (index === total - 1 && color === PALETTE[0]) return PALETTE[1];
  return color;
}

/** Readable label ink for a slice colour. */
export function textOn(color: string): { color: string; textShadow: string } {
  const hex = color.replace("#", "");
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.58
    ? { color: "#102435", textShadow: "0 1px 0 #fff8" }
    : { color: "#ffffff", textShadow: "0 1px 3px #132c3c" };
}

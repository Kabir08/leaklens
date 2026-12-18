export function mean(xs: number[]): number {
  if (xs.length === 0) return NaN;
  let total = 0;
  for (const x of xs) total += x;
  return total / xs.length;
}

export function percentile(sortedAsc: number[], p: number): number {
  if (sortedAsc.length === 0) return NaN;
  const clamped = Math.min(1, Math.max(0, p));
  const idx = Math.min(sortedAsc.length - 1, Math.max(0, Math.ceil(clamped * sortedAsc.length) - 1));
  return sortedAsc[idx];
}

export function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function round(value: number, digits: number): number {
  if (!Number.isFinite(value)) return value;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

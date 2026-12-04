/** Pure playback helpers so they are testable apart from any audio library. */

/** Segment = [wordIndex, startMs, endMs]. Returns the word being recited at `positionMs`, or null. */
export function activeWordIndex(segments: [number, number, number][], positionMs: number): number | null {
  for (const [idx, start, end] of segments) if (positionMs >= start && positionMs < end) return idx;
  return null;
}

export type RepeatRange = { from: number; to: number; repeat: number }; // repeat 0 = indefinitely

/**
 * After finishing `ayah` on pass `pass` (1-based), what plays next?
 * Returns null when the range has been played `repeat` times.
 */
export function nextAyahToPlay(r: RepeatRange, ayah: number, pass: number): { ayah: number; pass: number } | null {
  if (ayah < r.to) return { ayah: ayah + 1, pass };
  if (r.repeat === 0 || pass < r.repeat) return { ayah: r.from, pass: pass + 1 };
  return null;
}

export const sleepRemainingMs = (startedAt: number, durationMs: number, now: number) => Math.max(0, startedAt + durationMs - now);

export const PLAYBACK_SPEEDS = [0.75, 1, 1.25, 1.5] as const;

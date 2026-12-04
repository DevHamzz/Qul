import { weekStrip } from './progress.ts';
import type { Session } from './progress.ts';

/** Daily reading levels (2 min to 1 hr), the idea Quranly documents, with our own names. */
export const LEVELS = [
  { minutes: 2, name: 'Spark' },
  { minutes: 5, name: 'Steady' },
  { minutes: 10, name: 'Flow' },
  { minutes: 20, name: 'Focus' },
  { minutes: 30, name: 'Deep' },
  { minutes: 60, name: 'Immersion' },
] as const;

export const levelName = (minutes: number) => LEVELS.find((l) => l.minutes === minutes)?.name ?? 'Custom';

/** An offer, never automatic: only after 7 straight days of meeting the goal, and only upward one step. */
export function suggestNextLevel(sessions: Session[], goalMinutes: number, now: number): number | null {
  if (!weekStrip(sessions, goalMinutes, now).every((d) => d.goalMet)) return null;
  return LEVELS.find((l) => l.minutes > goalMinutes)?.minutes ?? null;
}

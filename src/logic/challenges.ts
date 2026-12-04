import type { Session } from './progress';

/**
 * Personal, private challenges. No ranking, no streak to lose, no penalty or guilt copy: an unfinished
 * challenge simply ends. Progress counts only what the app actually measured on this device.
 */
export type Metric = 'readMinutes' | 'verses' | 'listenMinutes';
export type Challenge = { id: string; title: string; blurb: string; metric: Metric; target: number; days: number };

export const CHALLENGES: Challenge[] = [
  { id: 'read-30-7', title: 'A week of reading', blurb: 'Read for 30 minutes in total over 7 days.', metric: 'readMinutes', target: 30, days: 7 },
  { id: 'read-100v-7', title: 'A hundred verses', blurb: 'Read 100 verses within 7 days.', metric: 'verses', target: 100, days: 7 },
  { id: 'listen-60-14', title: 'Listen along', blurb: 'Listen to recitation for 60 minutes within 14 days.', metric: 'listenMinutes', target: 60, days: 14 },
  { id: 'read-120-14', title: 'A steady fortnight', blurb: 'Read for 120 minutes in total over 14 days.', metric: 'readMinutes', target: 120, days: 14 },
];

const DAY = 86_400_000;
export type ChallengeStatus = { value: number; target: number; fraction: number; done: boolean; ended: boolean; daysLeft: number };

export function challengeStatus(c: Challenge, startedAt: number, now: number, reading: Session[], listening: { startedAt: number; seconds: number }[]): ChallengeStatus {
  const end = startedAt + c.days * DAY;
  const inWindow = (t: number) => t >= startedAt && t < end;
  let value = 0;
  if (c.metric === 'readMinutes') value = reading.filter((s) => inWindow(s.startedAt)).reduce((a, s) => a + s.seconds, 0) / 60;
  else if (c.metric === 'verses') value = reading.filter((s) => inWindow(s.startedAt)).reduce((a, s) => a + s.versesRead, 0);
  else value = listening.filter((s) => inWindow(s.startedAt)).reduce((a, s) => a + s.seconds, 0) / 60;
  value = Math.floor(value);
  const done = value >= c.target;
  return { value, target: c.target, fraction: Math.min(1, value / c.target), done, ended: !done && now >= end, daysLeft: Math.max(0, Math.ceil((end - now) / DAY)) };
}

/**
 * Revision scheduling for memorised passages.
 * Statuses are chosen by the USER. Completing a repetition counter never marks anything
 * memorised (spec §5F). The scheduler only decides when to ask the user to revisit.
 */
export type Status = 'learning' | 'reviewing' | 'memorised';
export type Recall = 'forgot' | 'hesitated' | 'recalled'; // self-reported after trying from memory

const INTERVALS = [1, 2, 4, 7, 14, 30, 60]; // days per Leitner-style box
const DAY = 86_400_000;

export type RevisionState = { box: number; nextReviewAt: number };

export const initialState = (now: number): RevisionState => ({ box: 0, nextReviewAt: now + INTERVALS[0] * DAY });

export function review(state: RevisionState, recall: Recall, now: number): RevisionState {
  const box = recall === 'recalled' ? Math.min(state.box + 1, INTERVALS.length - 1) : recall === 'hesitated' ? state.box : 0;
  return { box, nextReviewAt: now + INTERVALS[box] * DAY };
}

export const isDue = (state: RevisionState, now: number) => state.nextReviewAt <= now;

export function dueItems<T extends { state: RevisionState }>(items: T[], now: number): T[] {
  return items.filter((i) => isDue(i.state, now)).sort((a, b) => a.state.nextReviewAt - b.state.nextReviewAt);
}

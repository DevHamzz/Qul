export type Session = { startedAt: number; seconds: number; versesRead: number };

/** Local calendar day key, e.g. "2026-12-02". */
export const dayKey = (ms: number): string => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function minutesByDay(sessions: Session[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const s of sessions) m.set(dayKey(s.startedAt), (m.get(dayKey(s.startedAt)) ?? 0) + s.seconds / 60);
  return m;
}

/**
 * Streak = consecutive goal-met days ending today, or ending yesterday if today is still open.
 * Not having read yet today never breaks the streak; only a fully missed past day does.
 */
export function currentStreak(sessions: Session[], goalMinutes: number, now: number): number {
  const byDay = minutesByDay(sessions);
  const met = (ms: number) => (byDay.get(dayKey(ms)) ?? 0) >= goalMinutes;
  const DAY = 86_400_000;
  let cursor = now;
  if (!met(cursor)) cursor -= DAY; // today still open
  let n = 0;
  while (met(cursor)) {
    n++;
    cursor -= DAY;
  }
  return n;
}

/** Last 7 local days ending today, oldest first, for the weekly strip. */
export function weekStrip(sessions: Session[], goalMinutes: number, now: number) {
  const byDay = minutesByDay(sessions);
  return Array.from({ length: 7 }, (_, i) => {
    const ms = now - (6 - i) * 86_400_000;
    const minutes = byDay.get(dayKey(ms)) ?? 0;
    return { day: dayKey(ms), minutes, goalMet: minutes >= goalMinutes, read: minutes > 0 };
  });
}

export const totalVerses = (sessions: Session[]) => sessions.reduce((a, s) => a + s.versesRead, 0);
export const totalMinutes = (sessions: Session[]) => Math.round(sessions.reduce((a, s) => a + s.seconds, 0) / 60);

export type CalendarCell = { day: number; goalMet: boolean; read: boolean; future: boolean } | null;

/** Month grid, weeks start Monday, null = padding. Used by the progress calendar. */
export function monthGrid(sessions: Session[], goalMinutes: number, year: number, month: number, now: number): CalendarCell[] {
  const byDay = minutesByDay(sessions);
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const cells: CalendarCell[] = Array(lead).fill(null);
  for (let d = 1; d <= days; d++) {
    const ms = new Date(year, month, d, 12).getTime();
    const mins = byDay.get(dayKey(ms)) ?? 0;
    cells.push({ day: d, goalMet: mins >= goalMinutes, read: mins > 0, future: ms > now });
  }
  return cells;
}

/** Minutes per day for the last `n` days, oldest first (bar graph). */
export const lastDays = (sessions: Session[], n: number, now: number) => {
  const byDay = minutesByDay(sessions);
  return Array.from({ length: n }, (_, i) => {
    const ms = now - (n - 1 - i) * 86_400_000;
    return { day: dayKey(ms), minutes: byDay.get(dayKey(ms)) ?? 0 };
  });
};

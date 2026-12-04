export type BoardRow = { userId: string; displayName: string; minutes: number; verses: number };
export type RankedRow = BoardRow & { rank: number; isMe: boolean };

/** Competition ranking (1,1,3): ties share a rank; ties are ordered by name so the order is stable. */
export function buildBoard(rows: BoardRow[], meId: string): RankedRow[] {
  const sorted = [...rows].sort((a, b) => b.minutes - a.minutes || a.displayName.localeCompare(b.displayName));
  return sorted.map((r, i) => ({ ...r, rank: i > 0 && sorted[i - 1].minutes === r.minutes ? 0 : i + 1, isMe: r.userId === meId }))
    .reduce<RankedRow[]>((acc, r, i) => { acc.push({ ...r, rank: r.rank === 0 ? acc[i - 1].rank : r.rank }); return acc; }, []);
}

/** Board window in days, clamped so the endpoint cannot be used to pull a user's full history. */
export const boardDays = (d: number) => Math.min(30, Math.max(1, Math.trunc(d) || 7));

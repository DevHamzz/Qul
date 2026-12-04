/** Pure last-write-wins merge used by the bookmark/collection sync. Newer updatedAt wins; ties keep local. */
type Row = { id: string; updatedAt: number };
export function pickRemote<T extends Row>(local: T[], remote: T[]): T[] {
  const byId = new Map(local.map((r) => [r.id, r]));
  return remote.filter((r) => { const l = byId.get(r.id); return !l || r.updatedAt > l.updatedAt; });
}
/** Local rows the server has not seen yet (or that changed since the last successful sync). */
export function pendingPush<T extends Row>(local: T[], lastSync: number): T[] {
  return local.filter((r) => r.updatedAt > lastSync);
}

export function chunk<T>(list: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

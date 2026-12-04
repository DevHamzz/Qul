/**
 * Tiny in-memory stand-in for PrismaService, implementing only what the services under test call.
 * Not a general Prisma emulator: extend it when a new query shape is needed.
 */
type Row = Record<string, any>;
const COMPOUND: Record<string, string[]> = { userId_wordKey: ['userId', 'wordKey'], userId_surahId_ayahNumber: ['userId', 'surahId', 'ayahNumber'] };
const ts = (v: any) => (v instanceof Date ? v.getTime() : v);

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([k, v]) => {
    if (k === 'OR') return (v as Row[]).some((w) => matches(row, w));
    if (COMPOUND[k]) return COMPOUND[k].every((f) => row[f] === (v as Row)[f]);
    if (v && typeof v === 'object' && !(v instanceof Date)) {
      const x = ts(row[k]);
      if ('in' in v) return (v.in as any[]).includes(row[k]);
      if ('gt' in v) return x > ts(v.gt);
      if ('gte' in v) return x >= ts(v.gte);
      if ('lt' in v) return x < ts(v.lt);
    }
    return ts(row[k]) === ts(v);
  });
}

class Table {
  rows: Row[] = [];
  constructor(private db: FakePrisma, private name: string, private defaults: () => Row = () => ({})) {}
  private withInclude(r: Row, include?: Row) {
    if (!include) return r;
    const out = { ...r };
    if (include.requester) out.requester = this.db.user.rows.find((u) => u.id === r.requesterId);
    if (include.addressee) out.addressee = this.db.user.rows.find((u) => u.id === r.addresseeId);
    return out;
  }
  async findUnique({ where }: { where: Row }) { return this.rows.find((r) => matches(r, where)) ?? null; }
  async findUniqueOrThrow(a: { where: Row }) { const r = await this.findUnique(a); if (!r) throw new Error('not found'); return r; }
  async findFirst({ where, orderBy }: { where?: Row; orderBy?: Row } = {}) {
    let list = this.rows.filter((r) => matches(r, where));
    if (orderBy) { const [k, dir] = Object.entries(orderBy)[0]; list = [...list].sort((a, b) => (ts(a[k]) - ts(b[k])) * (dir === 'desc' ? -1 : 1)); }
    return list[0] ?? null;
  }
  async findMany({ where, include }: { where?: Row; include?: Row } = {}) { return this.rows.filter((r) => matches(r, where)).map((r) => this.withInclude(r, include)); }
  async count({ where }: { where?: Row } = {}) { return this.rows.filter((r) => matches(r, where)).length; }
  async create({ data }: { data: Row }) {
    const row = { id: `${this.name}-${this.rows.length + 1}-${Math.random().toString(36).slice(2, 8)}`, createdAt: new Date(), updatedAt: new Date(), ...this.defaults(), ...data };
    if (this.name === 'bookmark' && this.rows.some((r) => r.userId === row.userId && r.surahId === row.surahId && r.ayahNumber === row.ayahNumber && (r.collectionId ?? null) === (row.collectionId ?? null) && r.id !== row.id)) throw new Error('unique constraint');
    this.rows.push(row); return row;
  }
  private apply(r: Row, data: Row) {
    for (const [k, v] of Object.entries(data)) r[k] = v && typeof v === 'object' && 'increment' in v ? r[k] + v.increment : v;
    r.updatedAt = new Date();
  }
  async update({ where, data }: { where: Row; data: Row }) { const r = this.rows.find((x) => matches(x, where)); if (!r) throw new Error('not found'); this.apply(r, data); return r; }
  async updateMany({ where, data }: { where?: Row; data: Row }) { const l = this.rows.filter((x) => matches(x, where)); l.forEach((r) => this.apply(r, data)); return { count: l.length }; }
  async upsert({ where, create, update }: { where: Row; create: Row; update: Row }) {
    const r = this.rows.find((x) => matches(x, where));
    if (r) { this.apply(r, update); return r; }
    return this.create({ data: create });
  }
  async delete({ where }: { where: Row }) { const i = this.rows.findIndex((x) => matches(x, where)); if (i < 0) throw new Error('not found'); return this.rows.splice(i, 1)[0]; }
  async deleteMany({ where }: { where?: Row } = {}) { const keep = this.rows.filter((r) => !matches(r, where)); const n = this.rows.length - keep.length; this.rows = keep; return { count: n }; }
  async groupBy({ by, where, _sum }: { by: string[]; where?: Row; _sum: Row }) {
    const groups = new Map<any, Row[]>();
    for (const r of this.rows.filter((x) => matches(x, where))) groups.set(r[by[0]], [...(groups.get(r[by[0]]) ?? []), r]);
    return [...groups.entries()].map(([k, rs]) => ({ [by[0]]: k, _sum: Object.fromEntries(Object.keys(_sum).map((f) => [f, rs.reduce((a, r) => a + r[f], 0)])) }));
  }
}

export class FakePrisma {
  user = new Table(this, 'user', () => ({ displayName: null, shareCode: null, shareProgress: false }));
  bookmark = new Table(this, 'bookmark', () => ({ deletedAt: null, note: null, collectionId: null, clientUpdatedAt: new Date(0) }));
  bookmarkCollection = new Table(this, 'collection', () => ({ deletedAt: null, color: null, clientUpdatedAt: new Date(0) }));
  readingSession = new Table(this, 'reading');
  listeningSession = new Table(this, 'listening');
  personalNote = new Table(this, 'note', () => ({ deletedAt: null, clientUpdatedAt: new Date(0) }));
  vocabularyProgress = new Table(this, 'vocab', () => ({ clientUpdatedAt: new Date(0) }));
  memorisationProgress = new Table(this, 'mem', () => ({ clientUpdatedAt: new Date(0) }));
  friendship = new Table(this, 'friendship', () => ({ status: 'pending' }));
  passwordReset = new Table(this, 'reset', () => ({ attempts: 0, usedAt: null }));
  refreshToken = new Table(this, 'refresh', () => ({ revokedAt: null }));
  async $transaction(ops: Promise<unknown>[]) { return Promise.all(ops); }
}

import { FakePrisma } from '../../test/fake-prisma';
import { SyncService } from './sync.service';

const ID_A = 'aaaaaaaa-0000-4000-8000-000000000001';
const ID_C = 'cccccccc-0000-4000-8000-000000000003';
const empty = { collections: [], bookmarks: [] };
const bm = (over: object = {}) => ({ id: ID_A, surahId: 2, ayahNumber: 255, updatedAt: 1000, ...over });

describe('SyncService', () => {
  let db: FakePrisma, sync: SyncService;
  beforeEach(() => { db = new FakePrisma(); sync = new SyncService(db as any); });

  it('does not let another user overwrite a bookmark id they do not own', async () => {
    await sync.push('alice', { ...empty, bookmarks: [bm({ note: 'mine' })] } as any);
    const res = await sync.push('bob', { ...empty, bookmarks: [bm({ note: 'hijack', updatedAt: 9999 })] } as any);
    expect(res.rejected).toEqual([ID_A]);
    expect((await db.bookmark.findUnique({ where: { id: ID_A } }))!.note).toBe('mine');
  });

  it('applies newer edits and ignores older ones', async () => {
    await sync.push('alice', { ...empty, bookmarks: [bm({ note: 'v1', updatedAt: 1000 })] } as any);
    await sync.push('alice', { ...empty, bookmarks: [bm({ note: 'old', updatedAt: 500 })] } as any);
    expect((await db.bookmark.findUnique({ where: { id: ID_A } }))!.note).toBe('v1');
    await sync.push('alice', { ...empty, bookmarks: [bm({ note: 'v2', updatedAt: 2000 })] } as any);
    expect((await db.bookmark.findUnique({ where: { id: ID_A } }))!.note).toBe('v2');
  });

  it("never links a bookmark to someone else's collection", async () => {
    await sync.push('alice', { collections: [{ id: ID_C, name: 'Alice', updatedAt: 1 }], bookmarks: [] } as any);
    await sync.push('bob', { collections: [], bookmarks: [bm({ id: 'bbbbbbbb-0000-4000-8000-000000000002', collectionId: ID_C })] } as any);
    expect((await db.bookmark.findUnique({ where: { id: 'bbbbbbbb-0000-4000-8000-000000000002' } }))!.collectionId).toBeNull();
  });

  it('treats sessions as append-only and idempotent', async () => {
    const s = { id: 'sess-0001', startedAt: 5000, seconds: 120, versesRead: 10 };
    await sync.push('alice', { ...empty, readingSessions: [s] } as any);
    await sync.push('alice', { ...empty, readingSessions: [{ ...s, seconds: 999 }] } as any);
    expect(db.readingSession.rows).toHaveLength(1);
    expect(db.readingSession.rows[0].seconds).toBe(120);
    const res = await sync.push('bob', { ...empty, readingSessions: [s] } as any);
    expect(res.rejected).toEqual(['sess-0001']);
  });

  it('pull returns only the caller’s rows, tombstones included', async () => {
    await sync.push('alice', { ...empty, bookmarks: [bm({ deletedAt: 1500 })] } as any);
    await sync.push('bob', { ...empty, bookmarks: [bm({ id: 'bbbbbbbb-0000-4000-8000-000000000002', surahId: 3 })] } as any);
    const out = await sync.pull('alice', 0);
    expect(out.bookmarks).toHaveLength(1);
    expect(out.bookmarks[0].deletedAt).toBe(1500);
  });
});

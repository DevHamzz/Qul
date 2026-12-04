import * as Crypto from 'expo-crypto';
import * as SQLite from 'expo-sqlite';
import type { Session } from '@/logic/progress';

/**
 * On-device personal data. Qur'anic content lives in a separate, read-only content DB
 * (Phase 2), so personal and static data never share a table. Rows carry a client-generated id
 * and updated_at/deleted_at so the Phase 6 sync can merge without losing work.
 */
let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export function getDb() {
  dbPromise ??= (async () => {
    const db = await SQLite.openDatabaseAsync('qul-user.db');
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS reading_sessions (
        id TEXT PRIMARY KEY, started_at INTEGER NOT NULL, seconds INTEGER NOT NULL, verses_read INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS notes (
        id TEXT PRIMARY KEY, surah_id INTEGER NOT NULL, ayah_number INTEGER NOT NULL,
        body TEXT NOT NULL, updated_at INTEGER NOT NULL, deleted_at INTEGER
      );
      CREATE INDEX IF NOT EXISTS idx_notes_ref ON notes (surah_id, ayah_number);
      CREATE TABLE IF NOT EXISTS bookmarks (
        id TEXT PRIMARY KEY, surah_id INTEGER NOT NULL, ayah_number INTEGER NOT NULL,
        updated_at INTEGER NOT NULL, deleted_at INTEGER, collection_id TEXT, note TEXT, UNIQUE (surah_id, ayah_number)
      );
      CREATE TABLE IF NOT EXISTS collections (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, color TEXT NOT NULL, updated_at INTEGER NOT NULL, deleted_at INTEGER
      );
      CREATE TABLE IF NOT EXISTS listening_sessions (
        id TEXT PRIMARY KEY, started_at INTEGER NOT NULL, seconds INTEGER NOT NULL, surah_id INTEGER NOT NULL, reciter_id INTEGER
      );
      CREATE TABLE IF NOT EXISTS vocab_progress (
        word_key TEXT PRIMARY KEY, box INTEGER NOT NULL, next_review_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS memorisation (
        surah_id INTEGER NOT NULL, ayah_number INTEGER NOT NULL, status TEXT NOT NULL,
        box INTEGER NOT NULL DEFAULT 0, next_review_at INTEGER, updated_at INTEGER NOT NULL,
        PRIMARY KEY (surah_id, ayah_number)
      );
    `);
    // Older installs created bookmarks before collections existed; add the columns if missing.
    // Sessions are append-only; `synced` marks rows the server already has (existing rows start unsynced).
    for (const t of ['reading_sessions', 'listening_sessions']) await db.execAsync(`ALTER TABLE ${t} ADD COLUMN synced INTEGER NOT NULL DEFAULT 0`).catch(() => {});
    for (const col of ['collection_id TEXT', 'note TEXT']) await db.execAsync(`ALTER TABLE bookmarks ADD COLUMN ${col}`).catch(() => {});
    return db;
  })();
  return dbPromise;
}

const uid = () => Crypto.randomUUID();

export async function addSession(s: Session) {
  const db = await getDb();
  await db.runAsync('INSERT INTO reading_sessions (id, started_at, seconds, verses_read) VALUES (?, ?, ?, ?)', uid(), s.startedAt, s.seconds, s.versesRead);
}

export async function listSessions(): Promise<Session[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ started_at: number; seconds: number; verses_read: number }>(
    'SELECT started_at, seconds, verses_read FROM reading_sessions ORDER BY started_at',
  );
  return rows.map((r) => ({ startedAt: r.started_at, seconds: r.seconds, versesRead: r.verses_read }));
}

export type Note = { id: string; surahId: number; ayahNumber: number; body: string; updatedAt: number };

export async function addNote(surahId: number, ayahNumber: number, body: string) {
  const db = await getDb();
  await db.runAsync('INSERT INTO notes VALUES (?, ?, ?, ?, ?, NULL)', uid(), surahId, ayahNumber, body.trim(), Date.now());
}

export async function searchNotes(query: string): Promise<Note[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ id: string; surah_id: number; ayah_number: number; body: string; updated_at: number }>(
    'SELECT id, surah_id, ayah_number, body, updated_at FROM notes WHERE deleted_at IS NULL AND body LIKE ? ORDER BY updated_at DESC',
    `%${query.replace(/[%_]/g, '')}%`,
  );
  return rows.map((r) => ({ id: r.id, surahId: r.surah_id, ayahNumber: r.ayah_number, body: r.body, updatedAt: r.updated_at }));
}

/** Soft delete so the deletion can sync; rows are purged after sync or on account deletion. */
export async function deleteNote(id: string) {
  const db = await getDb();
  await db.runAsync('UPDATE notes SET deleted_at = ?, updated_at = ? WHERE id = ?', Date.now(), Date.now(), id);
}

// ───────── Bookmarks ─────────
/** Returns true if the verse is bookmarked after the call. Soft-deletes so removal can sync. */
export async function toggleBookmark(surahId: number, ayahNumber: number): Promise<boolean> {
  const db = await getDb();
  const now = Date.now();
  const row = await db.getFirstAsync<{ id: string; deleted_at: number | null }>('SELECT id, deleted_at FROM bookmarks WHERE surah_id = ? AND ayah_number = ?', surahId, ayahNumber);
  if (!row) { await db.runAsync('INSERT INTO bookmarks (id, surah_id, ayah_number, updated_at, deleted_at) VALUES (?, ?, ?, ?, NULL)', uid(), surahId, ayahNumber, now); return true; }
  if (row.deleted_at === null) { await db.runAsync('UPDATE bookmarks SET deleted_at = ?, updated_at = ? WHERE id = ?', now, now, row.id); return false; }
  await db.runAsync('UPDATE bookmarks SET deleted_at = NULL, updated_at = ? WHERE id = ?', now, row.id);
  return true;
}
export type BookmarkRow = { surahId: number; ayahNumber: number; updatedAt: number; collectionId: string | null; note: string | null };
export async function listBookmarks(): Promise<BookmarkRow[]> {
  const db = await getDb();
  const r = await db.getAllAsync<any>('SELECT surah_id, ayah_number, updated_at, collection_id, note FROM bookmarks WHERE deleted_at IS NULL ORDER BY updated_at DESC');
  return r.map((x) => ({ surahId: x.surah_id, ayahNumber: x.ayah_number, updatedAt: x.updated_at, collectionId: x.collection_id, note: x.note }));
}
export async function setBookmarkCollection(surahId: number, ayah: number, collectionId: string | null) {
  const db = await getDb();
  await db.runAsync('UPDATE bookmarks SET collection_id = ?, updated_at = ? WHERE surah_id = ? AND ayah_number = ?', collectionId, Date.now(), surahId, ayah);
}
export async function setBookmarkNote(surahId: number, ayah: number, note: string) {
  const db = await getDb();
  await db.runAsync('UPDATE bookmarks SET note = ?, updated_at = ? WHERE surah_id = ? AND ayah_number = ?', note.trim() || null, Date.now(), surahId, ayah);
}

// ───────── Collections (named, coloured groups of bookmarks) ─────────
export type Collection = { id: string; name: string; color: string };
export async function listCollections(): Promise<Collection[]> {
  const db = await getDb();
  return db.getAllAsync<Collection>('SELECT id, name, color FROM collections WHERE deleted_at IS NULL ORDER BY updated_at');
}
export async function createCollection(name: string, color: string) {
  const db = await getDb();
  await db.runAsync('INSERT INTO collections VALUES (?, ?, ?, ?, NULL)', uid(), name.trim(), color, Date.now());
}
export async function renameCollection(id: string, name: string) {
  const db = await getDb();
  if (name.trim()) await db.runAsync('UPDATE collections SET name = ?, updated_at = ? WHERE id = ?', name.trim(), Date.now(), id);
}
/** Deleting a collection keeps its bookmarks; they just become ungrouped. */
export async function deleteCollection(id: string) {
  const db = await getDb();
  const now = Date.now();
  await db.runAsync('UPDATE bookmarks SET collection_id = NULL, updated_at = ? WHERE collection_id = ?', now, id);
  await db.runAsync('UPDATE collections SET deleted_at = ?, updated_at = ? WHERE id = ?', now, now, id);
}
export async function bookmarkedAyahs(surahId: number): Promise<Set<number>> {
  const db = await getDb();
  const r = await db.getAllAsync<{ ayah_number: number }>('SELECT ayah_number FROM bookmarks WHERE surah_id = ? AND deleted_at IS NULL', surahId);
  return new Set(r.map((x) => x.ayah_number));
}

// ───────── Listening ─────────
export async function addListening(startedAt: number, seconds: number, surahId: number, reciterId: number | null) {
  if (seconds < 3) return;
  const db = await getDb();
  await db.runAsync('INSERT INTO listening_sessions (id, started_at, seconds, surah_id, reciter_id) VALUES (?, ?, ?, ?, ?)', uid(), startedAt, Math.round(seconds), surahId, reciterId);
}
export async function listeningMinutes(): Promise<number> {
  const db = await getDb();
  const r = await db.getFirstAsync<{ s: number | null }>('SELECT SUM(seconds) s FROM listening_sessions');
  return Math.round((r?.s ?? 0) / 60);
}

// ───────── Vocabulary (Leitner state per word key) ─────────
export type VocabState = { box: number; nextReviewAt: number };
export async function getVocabStates(): Promise<Map<string, VocabState>> {
  const db = await getDb();
  const r = await db.getAllAsync<{ word_key: string; box: number; next_review_at: number }>('SELECT word_key, box, next_review_at FROM vocab_progress');
  return new Map(r.map((x) => [x.word_key, { box: x.box, nextReviewAt: x.next_review_at }]));
}
export async function saveVocab(key: string, s: VocabState) {
  const db = await getDb();
  await db.runAsync('INSERT INTO vocab_progress VALUES (?, ?, ?, ?) ON CONFLICT(word_key) DO UPDATE SET box = excluded.box, next_review_at = excluded.next_review_at, updated_at = excluded.updated_at', key, s.box, s.nextReviewAt, Date.now());
}

// ───────── Memorisation (status is always chosen by the user) ─────────
export type MemStatus = 'learning' | 'reviewing' | 'memorised';
export type MemRow = { surahId: number; ayahNumber: number; status: MemStatus; box: number; nextReviewAt: number | null };
const memRow = (x: any): MemRow => ({ surahId: x.surah_id, ayahNumber: x.ayah_number, status: x.status, box: x.box, nextReviewAt: x.next_review_at });

export async function setMemStatus(surahId: number, from: number, to: number, status: MemStatus, firstReviewAt: number) {
  const db = await getDb();
  const now = Date.now();
  for (let a = from; a <= to; a++)
    await db.runAsync('INSERT INTO memorisation VALUES (?, ?, ?, 0, ?, ?) ON CONFLICT(surah_id, ayah_number) DO UPDATE SET status = excluded.status, updated_at = excluded.updated_at', surahId, a, status, firstReviewAt, now);
}
export async function recordRevision(surahId: number, ayah: number, box: number, nextReviewAt: number) {
  const db = await getDb();
  await db.runAsync('UPDATE memorisation SET box = ?, next_review_at = ?, updated_at = ? WHERE surah_id = ? AND ayah_number = ?', box, nextReviewAt, Date.now(), surahId, ayah);
}
export async function listMemorisation(surahId?: number): Promise<MemRow[]> {
  const db = await getDb();
  const r = surahId
    ? await db.getAllAsync('SELECT * FROM memorisation WHERE surah_id = ? ORDER BY ayah_number', surahId)
    : await db.getAllAsync('SELECT * FROM memorisation ORDER BY surah_id, ayah_number');
  return r.map(memRow);
}

// ───────── Sync support (bookmarks + collections) ─────────
export type SyncBookmark = { id: string; surahId: number; ayahNumber: number; collectionId: string | null; note: string | null; updatedAt: number; deletedAt: number | null };
export type SyncCollection = { id: string; name: string; color: string | null; updatedAt: number; deletedAt: number | null };
export type SyncReading = { id: string; startedAt: number; seconds: number; versesRead: number };
export type SyncListening = { id: string; startedAt: number; seconds: number; surahId: number; reciterId: number | null };
export type SyncNote = { id: string; surahId: number; ayahNumber: number; body: string; updatedAt: number; deletedAt: number | null };
/** `id` is the natural key so the generic merge in logic/syncMerge works for every table. */
export type SyncVocab = { id: string; wordKey: string; box: number; nextReviewAt: number; updatedAt: number };
export type SyncMem = { id: string; surahId: number; ayahNumber: number; status: string; box: number; nextReviewAt: number | null; updatedAt: number };

export async function localSyncState() {
  const db = await getDb();
  const q = <T,>(sql: string) => db.getAllAsync<any>(sql) as Promise<T[]>;
  const [b, c, n, v, m, rs, ls] = await Promise.all([
    q('SELECT id, surah_id, ayah_number, collection_id, note, updated_at, deleted_at FROM bookmarks'),
    q('SELECT id, name, color, updated_at, deleted_at FROM collections'),
    q('SELECT id, surah_id, ayah_number, body, updated_at, deleted_at FROM notes'),
    q('SELECT word_key, box, next_review_at, updated_at FROM vocab_progress'),
    q('SELECT surah_id, ayah_number, status, box, next_review_at, updated_at FROM memorisation'),
    q('SELECT id, started_at, seconds, verses_read FROM reading_sessions WHERE synced = 0'),
    q('SELECT id, started_at, seconds, surah_id, reciter_id FROM listening_sessions WHERE synced = 0'),
  ]);
  return {
    bookmarks: b.map((r: any): SyncBookmark => ({ id: r.id, surahId: r.surah_id, ayahNumber: r.ayah_number, collectionId: r.collection_id, note: r.note, updatedAt: r.updated_at, deletedAt: r.deleted_at })),
    collections: c.map((r: any): SyncCollection => ({ id: r.id, name: r.name, color: r.color, updatedAt: r.updated_at, deletedAt: r.deleted_at })),
    notes: n.map((r: any): SyncNote => ({ id: r.id, surahId: r.surah_id, ayahNumber: r.ayah_number, body: r.body, updatedAt: r.updated_at, deletedAt: r.deleted_at })),
    vocab: v.map((r: any): SyncVocab => ({ id: r.word_key, wordKey: r.word_key, box: r.box, nextReviewAt: r.next_review_at, updatedAt: r.updated_at })),
    memorisation: m.map((r: any): SyncMem => ({ id: `${r.surah_id}:${r.ayah_number}`, surahId: r.surah_id, ayahNumber: r.ayah_number, status: r.status, box: r.box, nextReviewAt: r.next_review_at, updatedAt: r.updated_at })),
    readingSessions: rs.map((r: any): SyncReading => ({ id: r.id, startedAt: r.started_at, seconds: r.seconds, versesRead: r.verses_read })),
    listeningSessions: ls.map((r: any): SyncListening => ({ id: r.id, startedAt: r.started_at, seconds: r.seconds, surahId: r.surah_id, reciterId: r.reciter_id })),
  };
}

export async function markSessionsSynced(readingIds: string[], listeningIds: string[]) {
  const db = await getDb();
  for (const id of readingIds) await db.runAsync('UPDATE reading_sessions SET synced = 1 WHERE id = ?', id);
  for (const id of listeningIds) await db.runAsync('UPDATE listening_sessions SET synced = 1 WHERE id = ?', id);
}

export type RemoteBundle = {
  collections: SyncCollection[]; bookmarks: SyncBookmark[]; notes: SyncNote[]; vocab: SyncVocab[]; memorisation: SyncMem[];
  readingSessions: SyncReading[]; listeningSessions: SyncListening[];
};
/** Writes already-decided remote rows (see logic/syncMerge). Does not bump updated_at, so they are not re-pushed as edits. */
export async function applyRemote(r: RemoteBundle) {
  const db = await getDb();
  for (const c of r.collections)
    await db.runAsync('INSERT OR REPLACE INTO collections (id, name, color, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?)', c.id, c.name, c.color ?? '#69D5C5', c.updatedAt, c.deletedAt);
  for (const b of r.bookmarks) {
    await db.runAsync('DELETE FROM bookmarks WHERE surah_id = ? AND ayah_number = ? AND id <> ?', b.surahId, b.ayahNumber, b.id);
    await db.runAsync('INSERT OR REPLACE INTO bookmarks (id, surah_id, ayah_number, updated_at, deleted_at, collection_id, note) VALUES (?, ?, ?, ?, ?, ?, ?)',
      b.id, b.surahId, b.ayahNumber, b.updatedAt, b.deletedAt, b.collectionId, b.note);
  }
  for (const n of r.notes)
    await db.runAsync('INSERT OR REPLACE INTO notes (id, surah_id, ayah_number, body, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?, ?)', n.id, n.surahId, n.ayahNumber, n.body, n.updatedAt, n.deletedAt);
  for (const v of r.vocab)
    await db.runAsync('INSERT OR REPLACE INTO vocab_progress (word_key, box, next_review_at, updated_at) VALUES (?, ?, ?, ?)', v.wordKey, v.box, v.nextReviewAt, v.updatedAt);
  for (const m of r.memorisation)
    await db.runAsync('INSERT OR REPLACE INTO memorisation (surah_id, ayah_number, status, box, next_review_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)', m.surahId, m.ayahNumber, m.status, m.box, m.nextReviewAt, m.updatedAt);
  for (const s of r.readingSessions)
    await db.runAsync('INSERT OR IGNORE INTO reading_sessions (id, started_at, seconds, verses_read, synced) VALUES (?, ?, ?, ?, 1)', s.id, s.startedAt, s.seconds, s.versesRead);
  for (const s of r.listeningSessions)
    await db.runAsync('INSERT OR IGNORE INTO listening_sessions (id, started_at, seconds, surah_id, reciter_id, synced) VALUES (?, ?, ?, ?, ?, 1)', s.id, s.startedAt, s.seconds, s.surahId, s.reciterId);
}

/** Remove synced personal rows from this device (used on account deletion if the user also wants local data gone). */
export async function wipeLocalPersonalData() {
  const db = await getDb();
  for (const t of ['reading_sessions', 'notes', 'bookmarks', 'collections', 'listening_sessions', 'vocab_progress', 'memorisation']) await db.runAsync(`DELETE FROM ${t}`);
}

export async function listListening(): Promise<{ startedAt: number; seconds: number }[]> {
  const db = await getDb();
  const r = await db.getAllAsync<{ started_at: number; seconds: number }>('SELECT started_at, seconds FROM listening_sessions ORDER BY started_at');
  return r.map((x) => ({ startedAt: x.started_at, seconds: x.seconds }));
}

import * as FS from 'expo-file-system';
import * as SQLite from 'expo-sqlite';

/**
 * Read-only Qur'an content DB (built by tools/ingest/build-db.ts). Kept separate from the
 * personal-data DB. If it is not installed, getContent() resolves null and screens show an
 * honest "content not installed" state; no Qur'anic text is ever hardcoded in the app.
 */
const NAME = 'qul-content.db';
const DIR = `${FS.documentDirectory}SQLite/`;
let dbP: Promise<SQLite.SQLiteDatabase | null> | null = null;

export function getContent() {
  dbP ??= (async () => {
    if (!(await FS.getInfoAsync(DIR + NAME)).exists) return null;
    const db = await SQLite.openDatabaseAsync(NAME);
    const has = await db.getFirstAsync<{ n: number }>("SELECT COUNT(*) n FROM sqlite_master WHERE name IN ('ayahs','meta')");
    return has?.n === 2 ? db : null;
  })();
  return dbP;
}

/**
 * Downloads the bundle over HTTPS to a temp file, checks its MD5 when one is configured
 * (EXPO_PUBLIC_CONTENT_MD5, printed by build-db), then swaps it in.
 */
export async function installContent(url: string, expectedMd5?: string) {
  await FS.makeDirectoryAsync(DIR, { intermediates: true }).catch(() => {});
  const tmp = `${DIR}${NAME}.part`;
  const res = await FS.downloadAsync(url, tmp);
  if (res.status !== 200) {
    await FS.deleteAsync(tmp, { idempotent: true });
    throw new Error(`Download failed (${res.status})`);
  }
  if (expectedMd5) {
    const info = await FS.getInfoAsync(tmp, { md5: true });
    if (!info.exists || info.md5 !== expectedMd5) {
      await FS.deleteAsync(tmp, { idempotent: true });
      throw new Error('Downloaded content failed its integrity check');
    }
  }
  const old = await getContent();
  await old?.closeAsync();
  dbP = null;
  await FS.deleteAsync(DIR + NAME, { idempotent: true });
  await FS.moveAsync({ from: tmp, to: DIR + NAME });
}

const need = async () => {
  const db = await getContent();
  if (!db) throw new Error('Qur’an content is not installed');
  return db;
};
/** Translation text can carry footnote markup; strip tags for display. */
const clean = (t: string | null) => (t ? t.replace(/<[^>]*>/g, '').trim() : null);

export type SurahRow = { id: number; nameArabic: string | null; nameSimple: string | null; ayahCount: number; revelation: string | null };
export async function listSurahs(): Promise<SurahRow[]> {
  const db = await need();
  const rows = await db.getAllAsync<any>('SELECT id, name_arabic, name_simple, ayah_count, revelation FROM surahs ORDER BY id');
  if (rows.length) return rows.map((r) => ({ id: r.id, nameArabic: r.name_arabic, nameSimple: r.name_simple, ayahCount: r.ayah_count, revelation: r.revelation }));
  const fb = await db.getAllAsync<any>('SELECT surah_id id, COUNT(*) n FROM ayahs GROUP BY surah_id ORDER BY surah_id');
  return fb.map((r) => ({ id: r.id, nameArabic: null, nameSimple: null, ayahCount: r.n, revelation: null }));
}

export type AyahView = { ayahNumber: number; text: string; tajweed: string | null; translation: string | null };
export async function getAyahs(surahId: number, translationId: number | null): Promise<AyahView[]> {
  const db = await need();
  const rows = await db.getAllAsync<any>(
    `SELECT a.ayah_number, a.text, a.tajweed, t.text AS translation FROM ayahs a
     LEFT JOIN translations t ON t.source_id = ? AND t.surah_id = a.surah_id AND t.ayah_number = a.ayah_number
     WHERE a.surah_id = ? ORDER BY a.ayah_number`,
    translationId ?? -1,
    surahId,
  );
  return rows.map((r) => ({ ayahNumber: r.ayah_number, text: r.text, tajweed: r.tajweed, translation: clean(r.translation) }));
}

export type Source = { id: number; name: string; licence: string; attribution: string };
export async function listSources(kind: string): Promise<Source[]> {
  const db = await need();
  return db.getAllAsync<Source>('SELECT id, name, licence, attribution FROM sources WHERE kind = ? ORDER BY name', kind);
}

export async function getWords(surahId: number, ayahNumber: number) {
  const db = await need();
  return db.getAllAsync<{ position: number; text: string; transliteration: string | null; meaning: string | null }>(
    'SELECT position, text, transliteration, meaning FROM words WHERE surah_id = ? AND ayah_number = ? ORDER BY position',
    surahId,
    ayahNumber,
  );
}

export type PoolWord = { key: string; arabic: string; meaning: string; transliteration: string | null };
export async function getWordPool(surahId: number): Promise<PoolWord[]> {
  const db = await need();
  const rows = await db.getAllAsync<any>(
    "SELECT surah_id, ayah_number, position, text, transliteration, meaning FROM words WHERE surah_id = ? AND meaning IS NOT NULL AND meaning != ''",
    surahId,
  );
  return rows.map((r) => ({ key: `${r.surah_id}:${r.ayah_number}:${r.position}`, arabic: r.text, meaning: r.meaning, transliteration: r.transliteration }));
}

export async function listReciters() {
  const db = await need();
  return db.getAllAsync<{ id: number; name: string }>('SELECT id, name FROM reciters ORDER BY name');
}

export type AudioVerse = { ayah: number; startMs: number; endMs: number; segments: [number, number, number][] | null };
export async function getAudio(reciterId: number, surahId: number) {
  const db = await need();
  const f = await db.getFirstAsync<{ url: string; duration_ms: number | null }>('SELECT url, duration_ms FROM audio_files WHERE reciter_id = ? AND surah_id = ?', reciterId, surahId);
  if (!f) return null;
  const v = await db.getAllAsync<any>('SELECT ayah_number, start_ms, end_ms, segments FROM audio_verses WHERE reciter_id = ? AND surah_id = ? ORDER BY ayah_number', reciterId, surahId);
  const verses: AudioVerse[] = v.map((r) => ({ ayah: r.ayah_number, startMs: r.start_ms, endMs: r.end_ms, segments: r.segments ? JSON.parse(r.segments) : null }));
  return { url: f.url, durationMs: f.duration_ms, verses };
}

export type SearchHit = { surahId: number; ayahNumber: number; text: string };
/** "2:255" jumps to a verse; anything else searches the chosen translation's text. */
export async function search(query: string, translationId: number | null): Promise<SearchHit[]> {
  const db = await need();
  const m = query.trim().match(/^(\d{1,3})\s*[:.]\s*(\d{1,3})$/);
  if (m) {
    const r = await db.getFirstAsync<any>('SELECT text FROM ayahs WHERE surah_id = ? AND ayah_number = ?', Number(m[1]), Number(m[2]));
    return r ? [{ surahId: Number(m[1]), ayahNumber: Number(m[2]), text: r.text }] : [];
  }
  if (query.trim().length < 3 || translationId == null) return [];
  const rows = await db.getAllAsync<any>(
    'SELECT surah_id, ayah_number, text FROM translations WHERE source_id = ? AND text LIKE ? LIMIT 30',
    translationId,
    `%${query.trim().replace(/[%_]/g, '')}%`,
  );
  return rows.map((r) => ({ surahId: r.surah_id, ayahNumber: r.ayah_number, text: clean(r.text) ?? '' }));
}

export type DailyAyah = { surahId: number; ayahNumber: number; text: string; translation: string | null; attribution: string | null };
/**
 * Verse of the day: a date-seeded pick from the installed text (not hand-curated, so it can land on any verse).
 * `dayNumber` is the local day count since the epoch, so the pick is stable all day and offline.
 */
export async function getDailyAyah(dayNumber: number, translationId: number | null): Promise<DailyAyah | null> {
  const db = await need();
  const c = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) n FROM ayahs');
  if (!c?.n) return null;
  const offset = ((dayNumber * 2654435761) >>> 0) % c.n;
  const r = await db.getFirstAsync<any>(
    `SELECT a.surah_id, a.ayah_number, a.text, t.text AS translation, s.attribution FROM ayahs a
     LEFT JOIN translations t ON t.source_id = ? AND t.surah_id = a.surah_id AND t.ayah_number = a.ayah_number
     LEFT JOIN sources s ON s.id = t.source_id
     ORDER BY a.surah_id, a.ayah_number LIMIT 1 OFFSET ?`,
    translationId ?? -1,
    offset,
  );
  return r ? { surahId: r.surah_id, ayahNumber: r.ayah_number, text: r.text, translation: clean(r.translation), attribution: r.attribution } : null;
}

export type WordRow = { position: number; text: string; meaning: string | null; transliteration: string | null };
export async function getWordsBySurah(surahId: number): Promise<Map<number, WordRow[]>> {
  const db = await need();
  const rows = await db.getAllAsync<any>('SELECT ayah_number, position, text, meaning, transliteration FROM words WHERE surah_id = ? ORDER BY ayah_number, position', surahId);
  const m = new Map<number, WordRow[]>();
  for (const r of rows) (m.get(r.ayah_number) ?? m.set(r.ayah_number, []).get(r.ayah_number)!).push({ position: r.position, text: r.text, meaning: r.meaning, transliteration: r.transliteration });
  return m;
}

// ───────── Tafsir, Juz and page browsing ─────────
export type TafsirEntry = { fromAyah: number; toAyah: number; text: string };
/** The tafsir passage that covers this ayah (QUL groups neighbouring verses into one passage). */
export async function getTafsir(sourceId: number, surahId: number, ayahNumber: number): Promise<TafsirEntry | null> {
  const db = await need();
  const r = await db.getFirstAsync<{ from_ayah: number; to_ayah: number; text: string }>(
    'SELECT from_ayah, to_ayah, text FROM tafsir WHERE source_id = ? AND surah_id = ? AND from_ayah <= ? AND to_ayah >= ? ORDER BY from_ayah DESC LIMIT 1',
    sourceId, surahId, ayahNumber, ayahNumber,
  );
  return r ? { fromAyah: r.from_ayah, toAyah: r.to_ayah, text: r.text } : null;
}

export type RangeStart = { n: number; surahId: number; ayahNumber: number };
/** First verse of each Juz (kind 'juz') or page. Empty when the script had no juz/page numbers. */
export async function listRangeStarts(kind: 'juz' | 'page'): Promise<RangeStart[]> {
  const db = await need();
  const col = kind === 'juz' ? 'juz' : 'page';
  const rows = await db.getAllAsync<any>(`SELECT ${col} AS n, MIN(surah_id * 1000 + ayah_number) AS k FROM ayahs WHERE ${col} IS NOT NULL GROUP BY ${col} ORDER BY ${col}`);
  return rows.map((r) => ({ n: r.n, surahId: Math.floor(r.k / 1000), ayahNumber: r.k % 1000 }));
}
export async function getRangeAyahs(kind: 'juz' | 'page', n: number, translationId: number | null) {
  const db = await need();
  const col = kind === 'juz' ? 'juz' : 'page';
  return db.getAllAsync<{ surahId: number; ayahNumber: number; text: string; translation: string | null }>(
    `SELECT a.surah_id AS surahId, a.ayah_number AS ayahNumber, a.text AS text, t.text AS translation FROM ayahs a
     LEFT JOIN translations t ON t.source_id = ? AND t.surah_id = a.surah_id AND t.ayah_number = a.ayah_number
     WHERE a.${col} = ? ORDER BY a.surah_id, a.ayah_number`, translationId, n,
  );
}

// ───────── Mushaf page view (line structure from a QUL mushaf-layout resource) ─────────
export type MushafLineRow = { line: number; type: string; centered: boolean; surahId: number | null; firstAyah: string | null; text: string };
export async function mushafPageCount(): Promise<number> {
  const db = await need();
  const r = await db.getFirstAsync<{ n: number | null }>('SELECT MAX(page) AS n FROM mushaf_lines');
  return r?.n ?? 0;
}
export async function getMushafPage(page: number): Promise<MushafLineRow[]> {
  const db = await need();
  const r = await db.getAllAsync<any>('SELECT line, line_type, centered, surah_id, first_ayah, text FROM mushaf_lines WHERE page = ? ORDER BY line', page);
  return r.map((x) => ({ line: x.line, type: x.line_type, centered: !!x.centered, surahId: x.surah_id, firstAyah: x.first_ayah, text: x.text }));
}

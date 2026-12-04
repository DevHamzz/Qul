/**
 * Validation for imported Qur'an datasets. Pure functions so they can run in CI
 * against any QUL export once it has been mapped into these shapes.
 * It only CHECKS text; it never edits or normalises Arabic.
 */

/** Ayah count per surah (1..114), the structural reference every import is checked against. */
export const AYAH_COUNTS: readonly number[] = [
  7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98, 135,
  112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45, 83, 182, 88, 75, 85,
  54, 53, 89, 59, 37, 35, 38, 29, 18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13,
  14, 11, 11, 18, 12, 12, 30, 52, 52, 44, 28, 28, 20, 56, 40, 31, 50, 40, 46, 42,
  29, 19, 36, 25, 22, 17, 19, 26, 30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11,
  11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6,
];
export const TOTAL_AYAHS = 6236;

export type AyahRow = { surahId: number; ayahNumber: number; text: string };
export type WordRow = { surahId: number; ayahNumber: number; position: number; text: string };
export type EntryRow = { surahId: number; ayahNumber: number; text: string };
export type SegmentRow = { surahId: number; ayahNumber: number; wordPosition: number; startMs: number; endMs: number };

export type Report = { errors: string[]; warnings: string[] };
const report = (): Report => ({ errors: [], warnings: [] });

export function validateReference(): Report {
  const r = report();
  if (AYAH_COUNTS.length !== 114) r.errors.push(`reference has ${AYAH_COUNTS.length} surahs, expected 114`);
  const sum = AYAH_COUNTS.reduce((a, b) => a + b, 0);
  if (sum !== TOTAL_AYAHS) r.errors.push(`reference ayah total ${sum}, expected ${TOTAL_AYAHS}`);
  return r;
}

/** Structure + ordering: every (surah, ayah) exists exactly once, none extra, text non-empty. */
export function validateAyahs(rows: AyahRow[]): Report {
  const r = report();
  const seen = new Set<string>();
  for (const row of rows) {
    const key = `${row.surahId}:${row.ayahNumber}`;
    if (seen.has(key)) r.errors.push(`duplicate ayah ${key}`);
    seen.add(key);
    const max = AYAH_COUNTS[row.surahId - 1];
    if (max === undefined) r.errors.push(`unknown surah ${row.surahId}`);
    else if (row.ayahNumber < 1 || row.ayahNumber > max) r.errors.push(`ayah ${key} outside 1..${max}`);
    if (!row.text || !row.text.trim()) r.errors.push(`empty text at ${key}`);
  }
  AYAH_COUNTS.forEach((count, i) => {
    for (let a = 1; a <= count; a++) if (!seen.has(`${i + 1}:${a}`)) r.errors.push(`missing ayah ${i + 1}:${a}`);
  });
  if (rows.length !== TOTAL_AYAHS) r.errors.push(`got ${rows.length} ayahs, expected ${TOTAL_AYAHS}`);
  return r;
}

/**
 * Word alignment: positions contiguous from 1 per ayah, and the joined words must equal the
 * ayah text once ayah-end markers are ignored by the caller-supplied comparator.
 */
export function validateWords(ayahs: AyahRow[], words: WordRow[], sameText: (joined: string, ayah: string) => boolean): Report {
  const r = report();
  const byAyah = new Map<string, WordRow[]>();
  for (const w of words) {
    const k = `${w.surahId}:${w.ayahNumber}`;
    (byAyah.get(k) ?? byAyah.set(k, []).get(k)!).push(w);
  }
  for (const a of ayahs) {
    const k = `${a.surahId}:${a.ayahNumber}`;
    const ws = (byAyah.get(k) ?? []).sort((x, y) => x.position - y.position);
    if (ws.length === 0) { r.errors.push(`no words for ${k}`); continue; }
    ws.forEach((w, i) => { if (w.position !== i + 1) r.errors.push(`non-contiguous word position at ${k} (got ${w.position}, expected ${i + 1})`); });
    if (!sameText(ws.map((w) => w.text).join(' '), a.text)) r.errors.push(`words do not reproduce ayah text at ${k}`);
  }
  return r;
}

/** Translation/tafsir: every entry maps to a real ayah; coverage gaps are warnings (many tafsirs group ayahs). */
export function validateEntries(label: string, entries: EntryRow[]): Report {
  const r = report();
  const covered = new Set<string>();
  for (const e of entries) {
    const max = AYAH_COUNTS[e.surahId - 1];
    if (max === undefined || e.ayahNumber < 1 || e.ayahNumber > max) r.errors.push(`${label}: entry for non-existent ayah ${e.surahId}:${e.ayahNumber}`);
    else covered.add(`${e.surahId}:${e.ayahNumber}`);
    if (!e.text?.trim()) r.warnings.push(`${label}: empty entry at ${e.surahId}:${e.ayahNumber}`);
  }
  const missing = TOTAL_AYAHS - covered.size;
  if (missing > 0) r.warnings.push(`${label}: covers ${covered.size}/${TOTAL_AYAHS} ayahs (${missing} missing)`);
  return r;
}

/** Audio segments: times monotonic, positive, within file duration, no overlap within an ayah. */
export function validateSegments(segments: SegmentRow[], durationMs: number): Report {
  const r = report();
  const sorted = [...segments].sort((a, b) => a.ayahNumber - b.ayahNumber || a.wordPosition - b.wordPosition);
  let prevEnd = -1;
  for (const s of sorted) {
    const k = `${s.surahId}:${s.ayahNumber}#${s.wordPosition}`;
    if (s.startMs < 0 || s.endMs <= s.startMs) r.errors.push(`bad range at ${k}`);
    if (s.endMs > durationMs) r.errors.push(`segment ${k} ends after file duration`);
    if (s.startMs < prevEnd) r.errors.push(`segment ${k} overlaps previous`);
    prevEnd = s.endMs;
  }
  return r;
}

export function merge(...reports: Report[]): Report {
  return { errors: reports.flatMap((x) => x.errors), warnings: reports.flatMap((x) => x.warnings) };
}

/** CI entry: exits non-zero if any error exists. */
export function assertValid(r: Report) {
  r.warnings.forEach((w) => console.warn('WARN', w));
  if (r.errors.length) {
    r.errors.slice(0, 50).forEach((e) => console.error('ERROR', e));
    throw new Error(`${r.errors.length} validation error(s)`);
  }
}

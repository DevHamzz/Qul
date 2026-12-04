/**
 * Builds out/qul-content.db from the importer's JSON output, re-validating first.
 *   node --experimental-strip-types build-db.ts <dir-with-ayahs.json> <sources.json>
 * sources.json lists each source you imported with its audited licence text, e.g.
 *   [{"id":1,"kind":"script","name":"...","licence":"...","attribution":"...","originUrl":"...","version":"...","offlineOk":true}]
 * Any source with offlineOk=false is NOT written, so it can never reach the offline bundle.
 */
import { readFileSync, rmSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { CONTENT_SCHEMA, CONTENT_SCHEMA_VERSION } from './contentSchema.ts';
import { assertValid, validateAyahs, validateEntries, merge } from './validate.ts';

export type BuildInput = {
  ayahs: { surahId: number; ayahNumber: number; juz?: number; page?: number; text: string; tajweedRaw?: string | null }[];
  words: { surahId: number; ayahNumber: number; position: number; text: string; transliteration?: string | null; meaning?: string | null }[];
  translations: { sourceId: number; surahId: number; ayahNumber: number; text: string }[];
  tafsir?: { sourceId: number; surahId: number; fromAyah: number; toAyah: number; text: string }[];
  mushafLines?: { page: number; line: number; type: string; centered: boolean; surahId: number | null; firstAyah: string | null; text: string }[];
  mushafSourceId?: number;
  surahs?: { id: number; nameArabic?: string; nameSimple?: string; revelation?: string; ayahCount: number }[];
  sources: { id: number; kind: string; name: string; licence: string; attribution: string; originUrl: string; version: string; offlineOk: boolean }[];
  reciters?: { id: number; name: string; sourceId: number }[];
  audioFiles?: { reciterId: number; surahId: number; url: string; durationMs: number | null }[];
  audioVerses?: { reciterId: number; surahId: number; ayahNumber: number; startMs: number; endMs: number; segments: [number, number, number][] | null }[];
  requireFull?: boolean;
};

/**
 * A source may only be marked offlineOk when someone has recorded a real licence and attribution for it.
 * This cannot prove the licence allows offline use (a human must read it), but it stops template text,
 * blanks and QUL's "no copyright information" notice from slipping through.
 */
export function assertLicences(sources: BuildInput['sources']) {
  const problems: string[] = [];
  for (const s of sources.filter((x) => x.offlineOk)) {
    const lic = (s.licence ?? '').trim();
    if (lic.length < 10 || /[<>]/.test(lic)) problems.push(`source ${s.id} (${s.name}): licence text is empty or still a template`);
    if (/(don'?t|do not) have copyright information|no copyright information/i.test(lic)) problems.push(`source ${s.id} (${s.name}): the licence says no copyright information exists; it cannot be offlineOk`);
    if (!(s.attribution ?? '').trim() || /[<>]/.test(s.attribution)) problems.push(`source ${s.id} (${s.name}): attribution is empty or still a template`);
  }
  if (problems.length) throw new Error(`Licence check failed:\n - ${problems.join('\n - ')}`);
}

export function buildDb(path: string, input: BuildInput) {
  assertLicences(input.sources);
  const reports = [validateEntries('translations', input.translations)];
  if (input.requireFull !== false) reports.push(validateAyahs(input.ayahs));
  assertValid(merge(...reports));

  const allowed = new Set(input.sources.filter((s) => s.offlineOk).map((s) => s.id));
  rmSync(path, { force: true });
  const db = new DatabaseSync(path);
  db.exec(CONTENT_SCHEMA);
  db.exec('BEGIN');
  const ins = (sql: string) => db.prepare(sql);
  for (const s of input.sources.filter((s) => s.offlineOk))
    ins('INSERT INTO sources VALUES (?,?,?,?,?,?,?,1)').run(s.id, s.kind, s.name, s.licence, s.attribution, s.originUrl, s.version);
  const sr = ins('INSERT INTO surahs VALUES (?,?,?,?,?)');
  for (const r of input.surahs ?? []) sr.run(r.id, r.nameArabic ?? null, r.nameSimple ?? null, r.revelation ?? null, r.ayahCount);
  const a = ins('INSERT INTO ayahs VALUES (?,?,?,?,?,?)');
  for (const r of input.ayahs) a.run(r.surahId, r.ayahNumber, r.juz ?? null, r.page ?? null, r.text, r.tajweedRaw ?? null);
  const w = ins('INSERT INTO words VALUES (?,?,?,?,?,?)');
  for (const r of input.words) w.run(r.surahId, r.ayahNumber, r.position, r.text, r.transliteration ?? null, r.meaning ?? null);
  const t = ins('INSERT INTO translations VALUES (?,?,?,?)');
  for (const r of input.translations) if (allowed.has(r.sourceId)) t.run(r.sourceId, r.surahId, r.ayahNumber, r.text);
  const tf = ins('INSERT INTO tafsir VALUES (?,?,?,?,?)');
  for (const r of input.tafsir ?? []) if (allowed.has(r.sourceId)) tf.run(r.sourceId, r.surahId, r.fromAyah, r.toAyah, r.text);
  if (input.mushafSourceId == null || allowed.has(input.mushafSourceId)) {
    const ml = ins('INSERT INTO mushaf_lines VALUES (?,?,?,?,?,?,?)');
    for (const r of input.mushafLines ?? []) ml.run(r.page, r.line, r.type, r.centered ? 1 : 0, r.surahId, r.firstAyah, r.text);
  }
  const rc = ins('INSERT INTO reciters VALUES (?,?,?)');
  for (const r of input.reciters ?? []) if (allowed.has(r.sourceId)) rc.run(r.id, r.name, r.sourceId);
  const okReciters = new Set((input.reciters ?? []).filter((r) => allowed.has(r.sourceId)).map((r) => r.id));
  const af = ins('INSERT INTO audio_files VALUES (?,?,?,?)');
  for (const r of input.audioFiles ?? []) if (okReciters.has(r.reciterId)) af.run(r.reciterId, r.surahId, r.url, r.durationMs);
  const av = ins('INSERT INTO audio_verses VALUES (?,?,?,?,?,?)');
  for (const r of input.audioVerses ?? []) if (okReciters.has(r.reciterId)) av.run(r.reciterId, r.surahId, r.ayahNumber, r.startMs, r.endMs, r.segments ? JSON.stringify(r.segments) : null);
  const checksum = createHash('sha256').update(JSON.stringify(input.ayahs.map((x) => x.text))).digest('hex');
  const m = ins('INSERT INTO meta VALUES (?,?)');
  m.run('schema_version', String(CONTENT_SCHEMA_VERSION));
  m.run('arabic_checksum', checksum);
  m.run('built_at', new Date().toISOString());
  db.exec('COMMIT');
  db.close();
  return { checksum };
}

if (process.argv[1]?.endsWith('build-db.ts')) {
  const [dir, sourcesFile] = process.argv.slice(2);
  const j = (f: string) => JSON.parse(readFileSync(f, 'utf8'));
  const sources = j(sourcesFile);
  const translations = j(`${dir}/translations.json`).map((t: any) => ({ ...t, sourceId: t.resourceId }));
  const ayahs = j(`${dir}/ayahs.json`);
  const surahs = (() => { try { return j(`${dir}/surahs.json`); } catch { return []; } })();
  const opt = (f: string) => { try { return j(`${dir}/${f}`); } catch { return []; } };
  const r = buildDb('out/qul-content.db', { reciters: opt('reciters.json'), audioFiles: opt('audio-files.json'), audioVerses: opt('audio-verses.json'), tafsir: opt('tafsir.json'), mushafLines: opt('mushaf-lines.json'), mushafSourceId: (() => { try { return j(`${dir}/mushaf-source.json`).sourceId; } catch { return undefined; } })(), surahs, ayahs, words: j(`${dir}/words.json`), translations, sources, requireFull: ayahs.length > 600 });
  console.log('built out/qul-content.db, arabic checksum', r.checksum);
}

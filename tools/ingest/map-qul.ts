/**
 * Maps QUL downloads (JSON) into the importer's output format, which build-db.ts turns into the app bundle.
 *
 *   node --experimental-strip-types map-qul.ts --script ayah-script.json \
 *     [--words word-script.json] [--word-meanings wbw-translation.json] [--word-translit wbw-translit.json] \
 *     --translation 2=translation-a.json --translation 3=translation-b.json --out out
 *
 * The number before "=" is the source id you give that resource in sources.json (its licence record).
 *
 * Shapes handled (from QUL's own docs, downloading-data.md and the script/translation tutorials):
 *   script       rows with verse_key "s:a", text, optional words[{position,text,location}], page_number, juz_number
 *   translation  { "s:a": { "t": "text" } }, or rows, or footnote-tag / chunk variants (footnotes are dropped)
 * Either an array of rows or an object keyed by "s:a" (or "s:a:w") is accepted.
 *
 * Rules: Arabic text is copied exactly as received. Ayah text is NEVER rebuilt from words. Tajweed is not mapped here:
 * QUL tajweed is font-dependent and its licence tab had no copyright information when checked.
 *
 * Layouts below come from QUL's own exporter code (app/jobs/export_*.rb, lib/audio_segment/tarteel.rb), not from guesses:
 *   translation .db (after bunzip2)  table verses(sura, ayah, text)                         -> --translation id=file.db
 *   tafsir .db                       table verses(sura, ayah, ayah_from, ayah_to, verses_count, text)  -> --tafsir id=file.db
 *   words .db                        table words(sura, ayah, position, [char_type, text], [translation|...])  (rows whose
 *                                    char_type is not 'word', e.g. the verse-end marker, are skipped)
 *   mushaf layout .db                table pages(page_number, line_number, line_type, is_centered, first_word_id, last_word_id, surah_number)
 *                                    -> --mushaf id=layout.db (with --words words.db). Word-id numbering is auto-detected and checked.
 *   audio                            audio_files.json [{surah,url,duration_ms,...}] and segments.json
 *                                    {"<surah>":[{ayah,start,end,words:[[wordIndex,startMs,endMs]]}]}, all in milliseconds
 *                                    -> --recitation reciterId,sourceId,Name,audio_files.json,segments.json
 * Downloads arrive as .bz2: run `bunzip2` first. Needs Node 22+ for node:sqlite.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { resolveMushaf } from './mushaf.ts';
import { AYAH_COUNTS, assertValid, merge, validateAyahs, validateEntries, validateSegments, validateWords } from './validate.ts';
import type { Report } from './validate.ts';

const KEY = /^(\d{1,3}):(\d{1,3})(?::(\d{1,3}))?$/;

type Entry = [string, any];
/** Normalises "array of rows" and "object keyed by verse_key/location" into [key, value] pairs. */
function entries(json: unknown, label: string): Entry[] {
  if (Array.isArray(json)) {
    return json.map((row, i) => {
      const key = row?.verse_key ?? row?.ayah_key ?? row?.location ?? (row?.surah != null && row?.ayah != null ? `${row.surah}:${row.ayah}` : undefined);
      if (!key) throw new Error(`${label}: row ${i} has no verse_key/location (keys: ${Object.keys(row ?? {}).join(', ')})`);
      return [String(key), row] as Entry;
    });
  }
  if (json && typeof json === 'object') return Object.entries(json as Record<string, unknown>);
  throw new Error(`${label}: expected an array or an object`);
}

/** Plain text out of simple, footnote-tag and chunk translation variants. Footnote markers are dropped. */
export function translationText(v: any): string {
  const t = typeof v === 'string' ? v : v?.t ?? v?.text ?? '';
  if (Array.isArray(t)) return t.map((c: any) => (typeof c === 'string' ? c : c?.type === 'f' ? '' : c?.text ?? '')).join('').trim();
  return String(t).replace(/<sup[^>]*>[\s\S]*?<\/sup>/g, '').replace(/<[^>]+>/g, '').trim();
}

export type MapOptions = {
  script: string;
  words?: string;
  wordMeanings?: string;
  wordTranslit?: string;
  translations: { sourceId: number; file: string }[];
  tafsir?: { sourceId: number; file: string }[];
  mushaf?: { sourceId: number; layoutDb: string }; // needs `words` to be the QUL words .db (with char_type)
  recitations?: { reciterId: number; sourceId: number; name: string; audioFiles: string; segments: string }[];
  outDir: string;
};

const read = (f: string) => JSON.parse(readFileSync(f, 'utf8'));
const isDb = (f: string) => /\.(db|sqlite3?)$/i.test(f);
function rows(f: string, sql: string): any[] {
  const db = new DatabaseSync(f, { readOnly: true });
  try { return db.prepare(sql).all() as any[]; } finally { db.close(); }
}
const cols = (f: string, table: string): string[] => rows(f, `PRAGMA table_info(${table})`).map((c) => c.name);
/** Translation-like file (json or sqlite) as [ "s:a", value ] pairs. */
function verseEntries(f: string): Entry[] {
  if (!isDb(f)) return entries(read(f), f);
  return rows(f, 'SELECT sura, ayah, text FROM verses').map((r) => [`${r.sura}:${r.ayah}`, r.text] as Entry);
}

export function mapQul(o: MapOptions) {
  const report: Report = { errors: [], warnings: [] };

  // Ayahs: text copied verbatim from the ayah-by-ayah script.
  const ayahs: any[] = [];
  for (const [key, row] of entries(read(o.script), 'script')) {
    const m = key.match(KEY);
    if (!m || m[3]) { report.errors.push(`script: unexpected key "${key}"`); continue; }
    const text = typeof row === 'string' ? row : row?.text;
    if (typeof text !== 'string') { report.errors.push(`script: no text at ${key}`); continue; }
    ayahs.push({
      surahId: Number(m[1]), ayahNumber: Number(m[2]), text,
      juz: row?.juz_number ?? undefined, page: row?.page_number ?? undefined, tajweedRaw: null,
    });
  }
  ayahs.sort((a, b) => a.surahId - b.surahId || a.ayahNumber - b.ayahNumber);

  // Words (optional), with meanings / transliteration from separate word-level resources.
  const words: any[] = [];
  const lookup = (file?: string) => {
    const map = new Map<string, string>();
    if (file) {
      if (isDb(file)) {
        const c = cols(file, 'words');
        const col = ['translation', 'transliteration', 'text'].find((x) => c.includes(x));
        if (!col) throw new Error(`${file}: words table has none of translation/transliteration/text (has ${c.join(', ')})`);
        for (const r of rows(file, `SELECT sura, ayah, position, ${col} AS v FROM words`)) map.set(`${r.sura}:${r.ayah}:${r.position}`, translationText(r.v));
      } else for (const [k, v] of entries(read(file), file)) map.set(k, translationText(v));
    }
    return map;
  };
  const meanings = lookup(o.wordMeanings);
  const translit = lookup(o.wordTranslit);
  if (o.words) {
    const add = (s: number, a: number, p: number, text: string) => {
      const loc = `${s}:${a}:${p}`;
      words.push({ surahId: s, ayahNumber: a, position: p, text, transliteration: translit.get(loc) ?? null, meaning: meanings.get(loc) ?? null });
    };
    const wordEntries: Entry[] = isDb(o.words)
      ? rows(o.words, 'SELECT * FROM words').filter((r) => r.char_type === undefined || r.char_type === 'word').map((r) => [`${r.sura}:${r.ayah}:${r.position}`, r.text] as Entry)
      : entries(read(o.words), 'words');
    for (const [key, row] of wordEntries) {
      const m = key.match(KEY);
      if (!m) { report.errors.push(`words: unexpected key "${key}"`); continue; }
      if (Array.isArray(row?.words)) for (const w of row.words) add(Number(m[1]), Number(m[2]), Number(w.position), w.text);
      else if (m[3]) add(Number(m[1]), Number(m[2]), Number(m[3]), typeof row === 'string' ? row : row?.text);
      else report.errors.push(`words: ${key} has no words[]`);
    }
    words.sort((a, b) => a.surahId - b.surahId || a.ayahNumber - b.ayahNumber || a.position - b.position);
  }

  // Translations.
  const translations: any[] = [];
  for (const t of o.translations) {
    const rows: any[] = [];
    for (const [key, v] of verseEntries(t.file)) {
      const m = key.match(KEY);
      if (!m || m[3]) { report.errors.push(`${t.file}: unexpected key "${key}"`); continue; }
      rows.push({ resourceId: t.sourceId, surahId: Number(m[1]), ayahNumber: Number(m[2]), text: translationText(v) });
    }
    translations.push(...rows);
    const r = validateEntries(`translation ${t.sourceId}`, rows.map((x) => ({ surahId: x.surahId, ayahNumber: x.ayahNumber, text: x.text })));
    report.errors.push(...r.errors); report.warnings.push(...r.warnings);
  }

  // Tafsir: QUL groups verses; each row starts at `ayah`, spanning ayah_from..ayah_to ("s:a" keys). Text is kept as received.
  const tafsir: any[] = [];
  for (const t of o.tafsir ?? []) {
    if (!isDb(t.file)) { report.errors.push(`${t.file}: tafsir must be the QUL .db export`); continue; }
    for (const r of rows(t.file, 'SELECT sura, ayah, ayah_from, ayah_to, text FROM verses')) {
      const from = String(r.ayah_from ?? `${r.sura}:${r.ayah}`).match(KEY), to = String(r.ayah_to ?? `${r.sura}:${r.ayah}`).match(KEY);
      if (!from || !to || Number(from[1]) !== Number(r.sura) || Number(to[1]) !== Number(r.sura)) { report.errors.push(`tafsir ${t.sourceId}: bad range at ${r.sura}:${r.ayah}`); continue; }
      if (typeof r.text !== 'string' || !r.text.trim()) { report.warnings.push(`tafsir ${t.sourceId}: empty entry at ${r.sura}:${r.ayah}`); continue; }
      tafsir.push({ sourceId: t.sourceId, surahId: Number(r.sura), fromAyah: Number(from[2]), toAyah: Number(to[2]), text: r.text });
    }
  }

  // Audio (milliseconds throughout, per QUL's exporter).
  const reciters: any[] = [], audioFiles: any[] = [], audioVerses: any[] = [];
  for (const rc of o.recitations ?? []) {
    reciters.push({ id: rc.reciterId, name: rc.name, sourceId: rc.sourceId });
    const files = read(rc.audioFiles);
    if (!Array.isArray(files)) { report.errors.push(`${rc.audioFiles}: expected an array`); continue; }
    for (const f of files) {
      if (!(f?.surah >= 1 && f?.surah <= 114) || typeof f.url !== 'string') { report.errors.push(`${rc.audioFiles}: bad row ${JSON.stringify(f)}`); continue; }
      audioFiles.push({ reciterId: rc.reciterId, surahId: f.surah, url: f.url, durationMs: f.duration_ms ?? null });
    }
    const seg = read(rc.segments);
    for (const [surah, list] of Object.entries(seg as Record<string, any[]>)) {
      const sid = Number(surah);
      const dur = audioFiles.find((f) => f.reciterId === rc.reciterId && f.surahId === sid)?.durationMs ?? Infinity;
      const flat: any[] = [];
      for (const v of list) {
        if (!(v?.ayah >= 1) || !(v.end > v.start)) { report.errors.push(`segments ${rc.reciterId} ${sid}:${v?.ayah}: bad range`); continue; }
        const words = (v.words ?? []).filter((w: any) => Array.isArray(w) && w.length >= 3).map((w: any) => [w[0], w[1], w[2]]);
        audioVerses.push({ reciterId: rc.reciterId, surahId: sid, ayahNumber: v.ayah, startMs: v.start, endMs: v.end, segments: words.length ? words : null });
        for (const w of words) flat.push({ surahId: sid, ayahNumber: v.ayah, wordPosition: w[0], startMs: w[1], endMs: w[2] });
      }
      if (Number.isFinite(dur)) { const r2 = validateSegments(flat, dur); report.errors.push(...r2.errors); report.warnings.push(...r2.warnings); }
    }
  }

  // Mushaf layout: line structure from the layout .db, text from the script's own words.
  let mushafLines: any[] = [];
  if (o.mushaf) {
    if (!o.words || !isDb(o.words)) report.errors.push('--mushaf needs --words to be the QUL words .db (it must include the char_type column)');
    else {
      const sw = rows(o.words, 'SELECT sura, ayah, position, char_type, text FROM words ORDER BY sura, ayah, position')
        .map((r) => ({ surah: r.sura, ayah: r.ayah, position: r.position, charType: r.char_type ?? null, text: r.text }));
      try { mushafLines = resolveMushaf(rows(o.mushaf.layoutDb, 'SELECT * FROM pages'), sw).lines; }
      catch (e: any) { report.errors.push(`mushaf: ${e.message}`); }
    }
  }

  const parts = [report, validateAyahs(ayahs)];
  if (words.length) {
    // Word text may come from a different script than the ayah text, so a text mismatch is a warning;
    // structure (every ayah has words, contiguous positions) stays an error.
    const strip = (s: string) => s.replace(/[\s۝٠-٩۰-۹]/g, '');
    const w = validateWords(ayahs, words, (joined, ayah) => strip(joined) === strip(ayah));
    parts.push({ errors: w.errors.filter((e) => !e.includes('do not reproduce')), warnings: [...w.warnings, ...w.errors.filter((e) => e.includes('do not reproduce')).slice(0, 5).map((e) => `${e} (word script may differ from ayah script)`)] });
  }
  const final = merge(...parts);
  assertValid(final);

  mkdirSync(o.outDir, { recursive: true });
  writeFileSync(`${o.outDir}/ayahs.json`, JSON.stringify(ayahs));
  writeFileSync(`${o.outDir}/words.json`, JSON.stringify(words));
  writeFileSync(`${o.outDir}/translations.json`, JSON.stringify(translations));
  writeFileSync(`${o.outDir}/mushaf-lines.json`, JSON.stringify(mushafLines));
  if (o.mushaf) writeFileSync(`${o.outDir}/mushaf-source.json`, JSON.stringify({ sourceId: o.mushaf.sourceId }));
  writeFileSync(`${o.outDir}/tafsir.json`, JSON.stringify(tafsir));
  writeFileSync(`${o.outDir}/reciters.json`, JSON.stringify(reciters));
  writeFileSync(`${o.outDir}/audio-files.json`, JSON.stringify(audioFiles));
  writeFileSync(`${o.outDir}/audio-verses.json`, JSON.stringify(audioVerses));
  // Surah names are not in the script file; ids + counts only (the app falls back to "Surah N").
  writeFileSync(`${o.outDir}/surahs.json`, JSON.stringify(AYAH_COUNTS.map((n, i) => ({ id: i + 1, ayahCount: n }))));
  return { ayahs: ayahs.length, words: words.length, translations: translations.length, tafsir: tafsir.length, mushafLines: mushafLines.length, audioVerses: audioVerses.length, warnings: final.warnings };
}

if (process.argv[1]?.endsWith('map-qul.ts')) {
  const a = process.argv.slice(2);
  const get = (f: string) => { const i = a.indexOf(f); return i >= 0 ? a[i + 1] : undefined; };
  const trs = a.flatMap((x, i) => (x === '--translation' ? [a[i + 1]] : [])).map((s) => { const [id, ...f] = s.split('='); return { sourceId: Number(id), file: f.join('=') }; });
  const multi = (f: string) => a.flatMap((x, i) => (x === f ? [a[i + 1]] : []));
  const kv = (f: string) => multi(f).map((s) => { const [id, ...r] = s.split('='); return { sourceId: Number(id), file: r.join('=') }; });
  const recs = multi('--recitation').map((s) => { const [id, src, name, af, sg] = s.split(','); return { reciterId: Number(id), sourceId: Number(src), name, audioFiles: af, segments: sg }; });
  const mushafArg = get('--mushaf');
  const mushaf = mushafArg ? (() => { const [id, ...f] = mushafArg.split('='); return { sourceId: Number(id), layoutDb: f.join('=') }; })() : undefined;
  const script = get('--script');
  if (!script) { console.error('usage: --script <ayah-script.json> [--words f] [--word-meanings f] [--word-translit f] [--translation id=file]... [--out dir]'); process.exit(2); }
  console.log(mapQul({ script, words: get('--words'), wordMeanings: get('--word-meanings'), wordTranslit: get('--word-translit'), translations: trs, tafsir: kv('--tafsir'), mushaf, recitations: recs, outDir: get('--out') ?? 'out' }));
}

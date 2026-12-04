import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assertLicences, buildDb } from './build-db.ts';

// Synthetic structure-only fixture to exercise the builder. It is never shipped.
const path = join(tmpdir(), `qul-test-${process.pid}.db`);
const ayahs = [1, 2, 3].map((n) => ({ surahId: 1, ayahNumber: n, text: `T${n}`, tajweedRaw: null }));
const sources = [
  { id: 1, kind: 'translation', name: 'allowed', licence: 'Test licence text', attribution: 'A', originUrl: 'u', version: '1', offlineOk: true },
  { id: 2, kind: 'translation', name: 'blocked', licence: 'Test licence text', attribution: 'A', originUrl: 'u', version: '1', offlineOk: false },
];
const translations = [
  { sourceId: 1, surahId: 1, ayahNumber: 1, text: 'x' },
  { sourceId: 2, surahId: 1, ayahNumber: 1, text: 'y' },
];
buildDb(path, { ayahs, words: [], translations, sources, requireFull: false });
const db = new DatabaseSync(path);
assert.equal((db.prepare('SELECT COUNT(*) c FROM ayahs').get() as any).c, 3);
// A source whose licence forbids offline use must never reach the bundle.
assert.equal((db.prepare('SELECT COUNT(*) c FROM translations WHERE source_id = 2').get() as any).c, 0);
assert.equal((db.prepare('SELECT COUNT(*) c FROM sources').get() as any).c, 1);
// A full import with missing ayahs must fail the build.
assert.throws(() => buildDb(path, { ayahs, words: [], translations, sources }));
db.close();
console.log('build-db tests passed');

// Schema ↔ query compatibility: the exact JOIN the reader uses, and the audio lookups the player uses.
{
  const p2 = join(tmpdir(), `qul-test2-${process.pid}.db`);
  buildDb(p2, {
    ayahs, requireFull: false,
    surahs: [{ id: 1, nameSimple: 'S', nameArabic: 'A', ayahCount: 3 }],
    words: [{ surahId: 1, ayahNumber: 1, position: 1, text: 'w', meaning: 'm' }],
    translations, sources,
    reciters: [{ id: 7, name: 'R', sourceId: 1 }, { id: 8, name: 'Blocked', sourceId: 2 }],
    audioFiles: [{ reciterId: 7, surahId: 1, url: 'https://x/a.mp3', durationMs: 1000 }, { reciterId: 8, surahId: 1, url: 'https://x/b.mp3', durationMs: 1000 }],
    audioVerses: [{ reciterId: 7, surahId: 1, ayahNumber: 1, startMs: 0, endMs: 500, segments: [[1, 0, 500]] }],
  });
  const d = new DatabaseSync(p2);
  const rows = d.prepare(`SELECT a.ayah_number, a.text, t.text AS translation FROM ayahs a
    LEFT JOIN translations t ON t.source_id = ? AND t.surah_id = a.surah_id AND t.ayah_number = a.ayah_number
    WHERE a.surah_id = ? ORDER BY a.ayah_number`).all(1, 1) as any[];
  assert.equal(rows.length, 3);
  assert.equal(rows[0].translation, 'x');
  assert.equal(rows[1].translation, null);
  assert.equal((d.prepare('SELECT COUNT(*) c FROM reciters').get() as any).c, 1); // reciter from a non-offline source dropped
  assert.equal((d.prepare('SELECT COUNT(*) c FROM audio_files').get() as any).c, 1);
  assert.deepEqual(JSON.parse((d.prepare('SELECT segments s FROM audio_verses WHERE reciter_id = 7').get() as any).s), [[1, 0, 500]]);
  d.close();
  console.log('content query compatibility passed');
}

// Daily-ayah query shape (date-seeded offset into the ordered verse list).
{
  const p3 = join(tmpdir(), `qul-test3-${process.pid}.db`);
  buildDb(p3, { ayahs, words: [], translations, sources, requireFull: false });
  const d = new DatabaseSync(p3);
  const n = (d.prepare('SELECT COUNT(*) n FROM ayahs').get() as any).n;
  for (const day of [0, 1, 20_800, 20_801]) {
    const offset = ((day * 2654435761) >>> 0) % n;
    const r = d.prepare(`SELECT a.surah_id, a.ayah_number, t.text AS translation, s.attribution FROM ayahs a
      LEFT JOIN translations t ON t.source_id = ? AND t.surah_id = a.surah_id AND t.ayah_number = a.ayah_number
      LEFT JOIN sources s ON s.id = t.source_id ORDER BY a.surah_id, a.ayah_number LIMIT 1 OFFSET ?`).get(1, offset) as any;
    assert.ok(r && r.ayah_number >= 1 && r.ayah_number <= n);
  }
  d.close();
  console.log('daily ayah query passed');
}

// Tafsir: only offline-allowed sources are written; lookup by covering range.
{
  const p4 = join(tmpdir(), `qul-test4-${process.pid}.db`);
  buildDb(p4, { ayahs, words: [], translations, sources, requireFull: false,
    tafsir: [{ sourceId: 1, surahId: 1, fromAyah: 1, toAyah: 3, text: 'g' }, { sourceId: 2, surahId: 1, fromAyah: 1, toAyah: 1, text: 'blocked' }] });
  const d = new DatabaseSync(p4);
  assert.equal((d.prepare('SELECT COUNT(*) c FROM tafsir').get() as any).c, 1);
  const hit = d.prepare('SELECT text FROM tafsir WHERE source_id = ? AND surah_id = ? AND from_ayah <= ? AND to_ayah >= ? ORDER BY from_ayah DESC LIMIT 1').get(1, 1, 2, 2) as any;
  assert.equal(hit.text, 'g');
  d.close();
  console.log('tafsir bundle passed');
}

// Licence guard: templates, blanks and "no copyright information" cannot be marked offlineOk.
{
  const base = { id: 9, kind: 'translation', name: 'x', licence: 'CC BY 4.0, attribution required', attribution: 'Author, via QUL', originUrl: 'u', version: '1', offlineOk: true };
  assertLicences([base]);
  assert.throws(() => assertLicences([{ ...base, licence: '<paste the Licence tab text verbatim>' }]));
  assert.throws(() => assertLicences([{ ...base, licence: "We don't have copyright information for this resource" }]));
  assert.throws(() => assertLicences([{ ...base, attribution: '' }]));
  assertLicences([{ ...base, licence: '', offlineOk: false }]); // not offline: nothing to check
  console.log('licence guard passed');
}

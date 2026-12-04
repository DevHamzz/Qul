import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mapQul, translationText } from './map-qul.ts';
import { AYAH_COUNTS } from './validate.ts';

// Synthetic fixtures that mimic the documented shapes. Placeholder text only; never shipped.
const dir = join(tmpdir(), `qul-map-${process.pid}`);
mkdirSync(dir, { recursive: true });
const keys = AYAH_COUNTS.flatMap((n, s) => Array.from({ length: n }, (_, a) => `${s + 1}:${a + 1}`));
const w = (p: string, o: unknown) => { writeFileSync(join(dir, p), JSON.stringify(o)); return join(dir, p); };

// Script as an array of rows with words[] and page/juz; translation as an object keyed by ayah key.
const script = w('script.json', keys.map((k) => ({ verse_key: k, text: `T ${k}`, page_number: 1, juz_number: 1, words: [{ position: 1, text: 'T', location: `${k}:1` }, { position: 2, text: k, location: `${k}:2` }] })));
const tr = w('tr.json', Object.fromEntries(keys.map((k) => [k, { t: `en ${k}<sup foot_note="1">1</sup>` }])));
const trChunks = w('tr2.json', Object.fromEntries(keys.map((k) => [k, { t: ['a ', { type: 'i', text: 'b' }, { type: 'f', text: '1' }] }])));

const out = join(dir, 'out');
const r = mapQul({ script, words: script, translations: [{ sourceId: 1, file: tr }, { sourceId: 2, file: trChunks }], outDir: out });
assert.equal(r.ayahs, 6236);
assert.equal(r.words, 6236 * 2);
assert.equal(r.translations, 6236 * 2);

const ayahs = JSON.parse(readFileSync(join(out, 'ayahs.json'), 'utf8'));
assert.equal(ayahs[0].text, 'T 1:1');          // text copied verbatim
assert.equal(ayahs[0].page, 1);
const trs = JSON.parse(readFileSync(join(out, 'translations.json'), 'utf8'));
assert.equal(trs[0].text, 'en 1:1');           // footnote marker removed
assert.equal(trs[0].resourceId, 1);
assert.equal(trs[6236].text, 'a b');           // chunk variant flattened, footnote chunk dropped

// Helper variants.
assert.equal(translationText('plain'), 'plain');
assert.equal(translationText({ t: 'x <b>y</b>' }), 'x y');

// A script missing an ayah must fail the build, not silently pass.
const broken = w('broken.json', keys.slice(1).map((k) => ({ verse_key: k, text: 'x' })));
assert.throws(() => mapQul({ script: broken, translations: [], outDir: join(dir, 'out2') }));

// A word row with a gap in positions is a structural error.
const gappy = w('gappy.json', keys.map((k) => ({ verse_key: k, words: [{ position: 1, text: 'a' }, { position: 3, text: 'b' }] })));
assert.throws(() => mapQul({ script, words: gappy, translations: [], outDir: join(dir, 'out3') }));

// --- Real QUL export layouts (sqlite + audio json), synthetic content ---
import { DatabaseSync } from 'node:sqlite';
const mk = (name: string, ddl: string, fill: (db: DatabaseSync) => void) => { const f = join(dir, name); const db = new DatabaseSync(f); db.exec(ddl); fill(db); db.close(); return f; };
const trDb = mk('tr.db', 'CREATE TABLE verses(sura integer, ayah integer, text text)', (db) => {
  const st = db.prepare('INSERT INTO verses VALUES (?,?,?)');
  for (const k of keys) { const [s, a] = k.split(':'); st.run(Number(s), Number(a), `db ${k}`); }
});
const tafDb = mk('taf.db', 'CREATE TABLE verses(sura integer, ayah integer, ayah_from text, ayah_to text, verses_count integer, text text)', (db) => {
  db.prepare('INSERT INTO verses VALUES (?,?,?,?,?,?)').run(1, 1, '1:1', '1:3', 3, '<p>group</p>');
  db.prepare('INSERT INTO verses VALUES (?,?,?,?,?,?)').run(1, 4, '1:4', '1:4', 1, 'single');
});
// words db with an 'end' marker row that must be skipped
const wDb = mk('w.db', 'CREATE TABLE words(sura integer, ayah integer, position integer, char_type text, text text)', (db) => {
  const st = db.prepare('INSERT INTO words VALUES (?,?,?,?,?)');
  for (const k of keys) { const [s, a] = k.split(':').map(Number); st.run(s, a, 1, 'word', 'w1'); st.run(s, a, 2, 'word', 'w2'); st.run(s, a, 3, 'end', '#'); }
});
const af = w('af.json', [{ surah: 1, version: 1, url: 'https://x/001.mp3', size_bytes: 1, duration_ms: 10000 }]);
const sg = w('sg.json', { '1': [{ ayah: 1, start: 0, end: 4000, words: [[1, 0, 2000], [2, 2000, 4000]] }, { ayah: 2, start: 4000, end: 9000, words: [[1, 4000, 6000]] }] });
const out4 = join(dir, 'out4');
const r4 = mapQul({ script, words: wDb, translations: [{ sourceId: 5, file: trDb }], tafsir: [{ sourceId: 9, file: tafDb }],
  recitations: [{ reciterId: 7, sourceId: 3, name: 'R', audioFiles: af, segments: sg }], outDir: out4 });
assert.equal(r4.words, 6236 * 2);               // 'end' marker skipped
assert.equal(r4.tafsir, 2);
assert.equal(r4.audioVerses, 2);
assert.equal(JSON.parse(readFileSync(join(out4, 'translations.json'), 'utf8'))[0].text, 'db 1:1');
const tj = JSON.parse(readFileSync(join(out4, 'tafsir.json'), 'utf8'));
assert.deepEqual([tj[0].fromAyah, tj[0].toAyah], [1, 3]);
assert.deepEqual(JSON.parse(readFileSync(join(out4, 'audio-verses.json'), 'utf8'))[0].segments, [[1, 0, 2000], [2, 2000, 4000]]);
// Segments past the file duration are rejected.
const sgBad = w('sgbad.json', { '1': [{ ayah: 1, start: 0, end: 20000, words: [[1, 0, 20000]] }] });
assert.throws(() => mapQul({ script, translations: [], recitations: [{ reciterId: 7, sourceId: 3, name: 'R', audioFiles: af, segments: sgBad }], outDir: join(dir, 'out5') }));

// Mushaf layout end-to-end through the mapper: every ayah line resolves from the words .db.
{
  const lay = mk('lay.db', 'CREATE TABLE pages(page_number integer, line_number integer, line_type text, is_centered integer, first_word_id integer, last_word_id integer, surah_number integer)', (db) => {
    db.prepare('INSERT INTO pages VALUES (1,1,?,1,NULL,NULL,1)').run('surah_name');
    db.prepare('INSERT INTO pages VALUES (1,2,?,0,1,100,NULL)').run('ayah');
    db.prepare('INSERT INTO pages VALUES (2,1,?,0,101,?,NULL)').run('ayah', 6236 * 2);
  });
  const r6 = mapQul({ script, words: wDb, translations: [], mushaf: { sourceId: 11, layoutDb: lay }, outDir: join(dir, 'out6') });
  assert.equal(r6.mushafLines, 3);
  const ml = JSON.parse(readFileSync(join(dir, 'out6', 'mushaf-lines.json'), 'utf8'));
  assert.equal(ml[1].text.split(' ').length, 100);
  // A layout that does not fit the word file fails the build.
  const badLay = mk('lay2.db', 'CREATE TABLE pages(page_number integer, line_number integer, line_type text, is_centered integer, first_word_id integer, last_word_id integer, surah_number integer)', (db) => { db.prepare('INSERT INTO pages VALUES (1,1,?,0,1,7,NULL)').run('ayah'); });
  assert.throws(() => mapQul({ script, words: wDb, translations: [], mushaf: { sourceId: 11, layoutDb: badLay }, outDir: join(dir, 'out7') }));
}

console.log('map-qul tests passed');

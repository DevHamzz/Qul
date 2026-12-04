/**
 * Fetches chapter audio metadata + verse/word timings for the reciters you choose.
 *   QF_CLIENT_ID=... QF_CLIENT_SECRET=... QF_AUTH_URL=... QF_ENV=... RECITERS="7:Name A,2:Name B" SURAHS=1-114 \
 *   node --experimental-strip-types fetch-audio.ts
 * RECITERS are CHAPTER-reciter ids from GET /content/api/v4/resources/chapter_reciters (not ayah-by-ayah ids).
 * ASSUMED route (parameters are documented, the literal path is not shown on the pages I read):
 *   /content/api/v4/chapter_recitations/{reciter_id}/{chapter_number}?segments=true
 * Segments are [word_index, start_ms, end_ms]; whether word_index is 0- or 1-based is UNCONFIRMED,
 * so the raw values are stored and the validator flags anything inconsistent.
 * This script stores only URLs for STREAMING. Downloading audio for offline use needs a licence check first.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { assertValid, merge, validateSegments } from './validate.ts';
import { auth, get } from './qf.ts';

const reciters = (process.env.RECITERS ?? '').split(',').filter(Boolean).map((p) => { const [id, ...n] = p.split(':'); return { id: Number(id), name: n.join(':') || `Reciter ${id}` }; });
if (!reciters.length) throw new Error('set RECITERS="id:name,..."');
const [from, to] = (process.env.SURAHS ?? '1-114').split('-').map(Number);

await auth();
const files: any[] = [], verses: any[] = [];
const report = merge();
for (const r of reciters) {
  for (let s = from; s <= (to ?? from); s++) {
    const d = await get(`/content/api/v4/chapter_recitations/${r.id}/${s}?segments=true`);
    const f = d.audio_file;
    files.push({ reciterId: r.id, surahId: s, url: f.audio_url, durationMs: f.duration ?? null });
    const segRows: any[] = [];
    for (const t of d.timestamps ?? []) {
      const ayahNumber = Number(String(t.verse_key).split(':')[1]);
      verses.push({ reciterId: r.id, surahId: s, ayahNumber, startMs: t.timestamp_from, endMs: t.timestamp_to, segments: t.segments ?? null });
      for (const [w, a, b] of t.segments ?? []) segRows.push({ surahId: s, ayahNumber, wordPosition: w, startMs: a, endMs: b });
    }
    if (f.duration) { const v = validateSegments(segRows, f.duration); report.errors.push(...v.errors.map((e) => `reciter ${r.id} surah ${s}: ${e}`)); }
    else report.warnings.push(`reciter ${r.id} surah ${s}: no duration, segment range not checked`);
  }
}
assertValid(report);
mkdirSync('out', { recursive: true });
writeFileSync('out/reciters.json', JSON.stringify(reciters.map((r) => ({ ...r, sourceId: Number(process.env.AUDIO_SOURCE_ID ?? 0) }))));
writeFileSync('out/audio-files.json', JSON.stringify(files));
writeFileSync('out/audio-verses.json', JSON.stringify(verses));
console.log(`wrote ${files.length} audio files, ${verses.length} verse timings`);

/**
 * Server-side importer for the Quran Foundation Content API (run on YOUR machine, never in the app).
 *
 *   QF_CLIENT_ID=... QF_CLIENT_SECRET=... QF_AUTH_URL=<token host from your Developer Console> \
 *   QF_ENV=prelive|production TRANSLATION_IDS=20 node --experimental-strip-types fetch-qf.ts
 *
 * Verified from the docs: Client Credentials grant, headers x-auth-token + x-client-id,
 * hosts apis-prelive.quran.foundation / apis.quran.foundation, per_page max 50,
 * verse fields text_uthmani / text_uthmani_tajweed, segments = [word_index, start_ms, end_ms].
 * NOT verified (confirm in the docs before relying on it): the exact verses-by-chapter route
 * (assumed /content/api/v4/verses/by_chapter/{n}), whether word_index is 0- or 1-based,
 * the tajweed markup format, and the terms for storing content offline.
 * Pre-live only contains surahs 1–2, so a full import needs production approval.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { AYAH_COUNTS, assertValid, merge, validateAyahs, validateEntries } from './validate.ts';

import { auth, get, translationIds } from './qf.ts';

async function main() {
  await auth();
  const maxSurah = process.env.QF_ENV === 'production' ? 114 : 2;
  // Chapter metadata: GET /content/api/v4/chapters is the one route the docs show verbatim.
  const ch = await get('/content/api/v4/chapters');
  const surahs = (ch.chapters ?? []).filter((c: any) => c.id <= maxSurah).map((c: any) => ({ id: c.id, nameArabic: c.name_arabic, nameSimple: c.name_simple, revelation: c.revelation_place, ayahCount: c.verses_count }));
  const ayahs: any[] = [], words: any[] = [], translations: any[] = [];

  for (let s = 1; s <= maxSurah; s++) {
    for (let page = 1; ; page++) {
      const q = new URLSearchParams({
        words: 'true',
        word_fields: 'text_uthmani',
        fields: 'text_uthmani,text_uthmani_tajweed',
        per_page: '50',
        page: String(page),
      });
      if (translationIds.length) q.set('translations', translationIds.join(','));
      const d = await get(`/content/api/v4/verses/by_chapter/${s}?${q}`);
      for (const v of d.verses) {
        ayahs.push({
          surahId: s, ayahNumber: v.verse_number, juz: v.juz_number, page: v.page_number,
          text: v.text_uthmani,
          tajweedRaw: v.text_uthmani_tajweed ?? null, // stored opaque until the markup is confirmed
        });
        for (const w of v.words ?? []) {
          if (w.char_type_name === 'end') continue; // verse-end marker is not a word
          words.push({ surahId: s, ayahNumber: v.verse_number, position: w.position, text: w.text_uthmani, transliteration: w.transliteration?.text ?? null, meaning: w.translation?.text ?? null });
        }
        for (const t of v.translations ?? []) translations.push({ resourceId: t.resource_id, surahId: s, ayahNumber: v.verse_number, text: t.text });
      }
      if (!d.pagination?.next_page) break;
    }
    console.log(`surah ${s}/${maxSurah} done`);
  }

  // Validate. A prelive run is partial by design, so structure errors are only fatal for full imports.
  const full = maxSurah === 114;
  const report = merge(
    full ? validateAyahs(ayahs) : { errors: [], warnings: [`partial import: surahs 1–${maxSurah} only`] },
    validateEntries('translations', translations),
  );
  const ayahsPerSurah = AYAH_COUNTS.slice(0, maxSurah);
  ayahsPerSurah.forEach((n, i) => {
    const got = ayahs.filter((a) => a.surahId === i + 1).length;
    if (got !== n) report.errors.push(`surah ${i + 1}: got ${got} ayahs, expected ${n}`);
  });
  assertValid(report);

  mkdirSync('out', { recursive: true });
  writeFileSync('out/surahs.json', JSON.stringify(surahs));
  writeFileSync('out/ayahs.json', JSON.stringify(ayahs));
  writeFileSync('out/words.json', JSON.stringify(words));
  writeFileSync('out/translations.json', JSON.stringify(translations));
  // A tajweed sample so the markup format can be confirmed before the renderer is written.
  writeFileSync('out/tajweed-sample.txt', ayahs.slice(0, 5).map((a) => a.tajweedRaw).join('\n'));
  console.log(`wrote ${ayahs.length} ayahs, ${words.length} words, ${translations.length} translation rows`);
}

main().catch((e) => { console.error(e); process.exit(1); });

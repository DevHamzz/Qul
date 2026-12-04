/**
 * Resolves a QUL mushaf-layout `pages` table (page_number, line_number, line_type, is_centered,
 * first_word_id, last_word_id, surah_number) against the script's words, producing one text line per row.
 *
 * Word ids are not documented as including or excluding the verse-end markers, so both numberings are
 * tried and the one whose total equals the layout's highest last_word_id is used. If neither matches, the
 * build fails instead of guessing. Line text is only ever the script's own word text, joined by spaces.
 */
export type LayoutRow = { page_number: number; line_number: number; line_type: string; is_centered: number | null; first_word_id: number | null; last_word_id: number | null; surah_number: number | null };
export type ScriptWord = { surah: number; ayah: number; position: number; charType: string | null; text: string };
export type MushafLine = { page: number; line: number; type: string; centered: boolean; surahId: number | null; firstAyah: string | null; text: string };

export function resolveMushaf(layout: LayoutRow[], words: ScriptWord[]): { lines: MushafLine[]; numbering: 'words-only' | 'with-markers' } {
  const wordsOnly = words.filter((w) => w.charType === null || w.charType === 'word');
  const maxId = Math.max(0, ...layout.map((r) => r.last_word_id ?? 0));
  const numbering = maxId === wordsOnly.length ? 'words-only' : maxId === words.length ? 'with-markers' : null;
  if (!numbering) throw new Error(`layout's highest word id (${maxId}) matches neither the word count (${wordsOnly.length}) nor word+marker count (${words.length}); wrong word file for this layout`);
  const seq = numbering === 'words-only' ? wordsOnly : words;

  const lines: MushafLine[] = [];
  const sorted = [...layout].sort((a, b) => a.page_number - b.page_number || a.line_number - b.line_number);
  let prevLast = 0;
  for (const r of sorted) {
    let text = '', firstAyah: string | null = null;
    if (r.line_type === 'ayah') {
      if (r.first_word_id == null || r.last_word_id == null || r.last_word_id < r.first_word_id) throw new Error(`page ${r.page_number} line ${r.line_number}: bad word range`);
      if (r.first_word_id !== prevLast + 1) throw new Error(`page ${r.page_number} line ${r.line_number}: words ${prevLast + 1}..${r.first_word_id - 1} are not on any line (gap or overlap)`);
      prevLast = r.last_word_id;
      const slice = seq.slice(r.first_word_id - 1, r.last_word_id);
      text = slice.map((w) => w.text).join(' ');
      firstAyah = `${slice[0].surah}:${slice[0].ayah}`;
    }
    lines.push({ page: r.page_number, line: r.line_number, type: r.line_type, centered: !!r.is_centered, surahId: r.surah_number, firstAyah, text });
  }
  if (prevLast !== seq.length) throw new Error(`layout covers ${prevLast} words but the script has ${seq.length}`);
  return { lines, numbering };
}

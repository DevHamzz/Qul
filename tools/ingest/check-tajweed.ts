/**
 * Confirms the tajweed parser against REAL importer output (out/ayahs.json from fetch-qf.ts):
 *   node --experimental-strip-types tools/ingest/check-tajweed.ts out/ayahs.json
 * Fails if stripping the markup does not give back the plain Arabic text, and lists every class name
 * seen so you can add any missing one to RULE_COLORS in src/logic/tajweed.ts.
 */
import { readFileSync } from 'node:fs';
import { canonicalRule, parseTajweed, RULE_COLORS } from '../../src/logic/tajweed.ts';

export function checkTajweed(rows: { surahId: number; ayahNumber: number; text: string; tajweedRaw?: string | null }[]) {
  const norm = (s: string) => s.replace(/[\s۝٠-٩۰-۹]/g, '');
  const classes = new Map<string, number>();
  const mismatches: string[] = [];
  let checked = 0;
  for (const r of rows) {
    if (!r.tajweedRaw) continue;
    checked++;
    for (const m of r.tajweedRaw.matchAll(/class=["']?([a-z0-9_]+)/g)) classes.set(m[1], (classes.get(m[1]) ?? 0) + 1);
    const joined = parseTajweed(r.tajweedRaw).map((x) => x.text).join('');
    if (/[<>]/.test(joined)) mismatches.push(`${r.surahId}:${r.ayahNumber} leftover markup`);
    else if (norm(joined) !== norm(r.text)) mismatches.push(`${r.surahId}:${r.ayahNumber} text differs from plain script`);
  }
  const unknown = [...classes.keys()].filter((c) => c !== 'end' && !RULE_COLORS[canonicalRule(c)]);
  return { checked, mismatches, unknown, classes: Object.fromEntries(classes) };
}

if (process.argv[1]?.endsWith('check-tajweed.ts')) {
  const res = checkTajweed(JSON.parse(readFileSync(process.argv[2], 'utf8')));
  console.log(res);
  if (!res.checked) { console.error('No tajweed text found. Did the importer request text_uthmani_tajweed?'); process.exit(1); }
  if (res.mismatches.length || res.unknown.length) process.exit(1);
}

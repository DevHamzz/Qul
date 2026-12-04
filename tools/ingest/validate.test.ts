import assert from 'node:assert/strict';
import { AYAH_COUNTS, TOTAL_AYAHS, validateAyahs, validateEntries, validateReference, validateSegments } from './validate.ts';

// The reference table itself must be internally consistent.
assert.equal(validateReference().errors.length, 0, 'reference table must have 114 surahs summing to 6236');
assert.equal(AYAH_COUNTS.length, 114);
assert.equal(AYAH_COUNTS.reduce((a, b) => a + b, 0), TOTAL_AYAHS);

// Synthetic structural rows (structure only — placeholder text is used purely to exercise the validator, never shipped).
const full = AYAH_COUNTS.flatMap((n, i) => Array.from({ length: n }, (_, j) => ({ surahId: i + 1, ayahNumber: j + 1, text: 'x' })));
assert.equal(validateAyahs(full).errors.length, 0);

// Missing and duplicate ayahs are caught.
assert.ok(validateAyahs(full.slice(1)).errors.some((e) => e.startsWith('missing ayah 1:1')));
assert.ok(validateAyahs([...full, full[0]]).errors.some((e) => e.startsWith('duplicate')));
assert.ok(validateAyahs([...full.slice(0, -1), { surahId: 114, ayahNumber: 7, text: 'x' }]).errors.length > 0);

// Entries pointing at non-existent ayahs are errors; partial coverage is only a warning.
assert.ok(validateEntries('t', [{ surahId: 1, ayahNumber: 8, text: 'x' }]).errors.length > 0);
assert.equal(validateEntries('t', [{ surahId: 1, ayahNumber: 1, text: 'x' }]).errors.length, 0);

// Segments: overlap and out-of-range are caught.
const seg = (a: number, w: number, s: number, e: number) => ({ surahId: 1, ayahNumber: a, wordPosition: w, startMs: s, endMs: e });
assert.equal(validateSegments([seg(1, 1, 0, 500), seg(1, 2, 500, 900)], 1000).errors.length, 0);
assert.ok(validateSegments([seg(1, 1, 0, 600), seg(1, 2, 500, 900)], 1000).errors.some((e) => e.includes('overlaps')));
assert.ok(validateSegments([seg(1, 1, 0, 1200)], 1000).errors.some((e) => e.includes('duration')));

console.log('ingest validator tests passed');

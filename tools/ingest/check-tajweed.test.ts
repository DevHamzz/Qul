import assert from 'node:assert/strict';
import { checkTajweed } from './check-tajweed.ts';
const ok = checkTajweed([{ surahId: 1, ayahNumber: 1, text: 'اب ج', tajweedRaw: '<tajweed class=ghunnah>اب</tajweed> ج <span class=end>١</span>' }]);
assert.deepEqual(ok.mismatches, []); assert.deepEqual(ok.unknown, []);
const bad = checkTajweed([{ surahId: 1, ayahNumber: 2, text: 'اب', tajweedRaw: '<tajweed class=zzz>ا</tajweed>' }]);
assert.equal(bad.mismatches.length, 1); assert.deepEqual(bad.unknown, ['zzz']);
console.log('check-tajweed tests passed');

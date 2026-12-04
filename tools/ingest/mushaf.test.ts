import assert from 'node:assert/strict';
import { resolveMushaf } from './mushaf.ts';
const mk = (withEnd: boolean) => [
  { surah: 1, ayah: 1, position: 1, charType: 'word', text: 'a' }, { surah: 1, ayah: 1, position: 2, charType: 'word', text: 'b' },
  ...(withEnd ? [{ surah: 1, ayah: 1, position: 3, charType: 'end', text: '#1' }] : []),
  { surah: 1, ayah: 2, position: 1, charType: 'word', text: 'c' },
  ...(withEnd ? [{ surah: 1, ayah: 2, position: 2, charType: 'end', text: '#2' }] : []),
];
const layout = (last: number) => [
  { page_number: 1, line_number: 1, line_type: 'surah_name', is_centered: 1, first_word_id: null, last_word_id: null, surah_number: 1 },
  { page_number: 1, line_number: 2, line_type: 'ayah', is_centered: 0, first_word_id: 1, last_word_id: 2, surah_number: null },
  { page_number: 1, line_number: 3, line_type: 'ayah', is_centered: 0, first_word_id: 3, last_word_id: last, surah_number: null },
];
const a = resolveMushaf(layout(3), mk(false));
assert.equal(a.numbering, 'words-only'); assert.equal(a.lines[1].text, 'a b'); assert.equal(a.lines[2].text, 'c'); assert.equal(a.lines[2].firstAyah, '1:2');
const b = resolveMushaf(layout(5), mk(true));
assert.equal(b.numbering, 'with-markers'); assert.equal(b.lines[1].text, 'a b'); assert.equal(b.lines[2].text, '#1 c #2'.replace('#1 ', '#1 ')); 
assert.throws(() => resolveMushaf(layout(9), mk(false)));                      // matches neither numbering
const gap = layout(3); gap[2].first_word_id = 4;
assert.throws(() => resolveMushaf(gap, mk(false)));                             // gap between lines
console.log('mushaf tests passed');

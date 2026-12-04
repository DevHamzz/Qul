import assert from 'node:assert/strict';
import { htmlToParagraphs } from './text.ts';
assert.deepEqual(htmlToParagraphs('<p>One &amp; two</p><p>Three<br>four</p>'), ['One & two', 'Three\nfour']);
assert.deepEqual(htmlToParagraphs('plain'), ['plain']);
console.log('text tests passed');

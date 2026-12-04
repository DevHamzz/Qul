import assert from 'node:assert/strict';
import { boardDays, buildBoard } from './board.ts';
const r = buildBoard([
  { userId: 'a', displayName: 'Zed', minutes: 30, verses: 1 }, { userId: 'b', displayName: 'Amir', minutes: 30, verses: 2 },
  { userId: 'c', displayName: 'Cara', minutes: 10, verses: 3 }, { userId: 'me', displayName: 'Me', minutes: 50, verses: 4 },
], 'me');
assert.deepEqual(r.map((x) => [x.displayName, x.rank]), [['Me', 1], ['Amir', 2], ['Zed', 2], ['Cara', 4]]);
assert.ok(r[0].isMe && !r[1].isMe);
assert.equal(boardDays(999), 30); assert.equal(boardDays(0), 7); assert.equal(boardDays(NaN), 7);
console.log('board tests passed');

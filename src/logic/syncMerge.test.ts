import assert from 'node:assert/strict';
import { chunk, pendingPush, pickRemote } from './syncMerge.ts';
const l = [{ id: 'a', updatedAt: 10 }, { id: 'b', updatedAt: 50 }];
const r = [{ id: 'a', updatedAt: 20 }, { id: 'b', updatedAt: 50 }, { id: 'c', updatedAt: 5 }];
assert.deepEqual(pickRemote(l, r).map((x) => x.id), ['a', 'c']); // newer and unknown win; tie keeps local
assert.deepEqual(pendingPush(l, 10).map((x) => x.id), ['b']);
assert.deepEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
console.log('syncMerge tests passed');

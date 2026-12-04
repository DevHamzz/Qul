import assert from 'node:assert/strict';
import { CHALLENGES, challengeStatus } from './challenges.ts';
const D = 86_400_000;
const c = CHALLENGES[0]; // 30 min / 7 days
const reading = [{ startedAt: 1 * D, seconds: 600, versesRead: 10 }, { startedAt: 3 * D, seconds: 1500, versesRead: 30 }, { startedAt: 20 * D, seconds: 9999, versesRead: 1 }];
let s = challengeStatus(c, 0, 4 * D, reading, []);
assert.equal(s.value, 35); assert.ok(s.done); assert.equal(s.fraction, 1);       // late session outside the window ignored
s = challengeStatus(c, 0, 10 * D, [reading[0]], []);
assert.ok(!s.done && s.ended && s.value === 10 && s.daysLeft === 0);
s = challengeStatus(CHALLENGES[2], 0, 2 * D, [], [{ startedAt: D, seconds: 1800 }]);
assert.equal(s.value, 30); assert.equal(s.daysLeft, 12);
console.log('challenges tests passed');

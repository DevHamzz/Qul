import assert from 'node:assert/strict';
import { currentStreak, totalMinutes, weekStrip } from './progress.ts';
import { initialState, isDue, review } from './revision.ts';
import { makeMcq, mulberry32 } from './exercises.ts';

const DAY = 86_400_000;
const now = new Date(2026, 11, 2, 12, 0, 0).getTime();
const s = (daysAgo: number, minutes: number) => ({ startedAt: now - daysAgo * DAY, seconds: minutes * 60, versesRead: 5 });

// Streak: today open, yesterday and day before met → 2, and not broken by "not yet today".
assert.equal(currentStreak([s(1, 5), s(2, 6)], 5, now), 2);
// Today met extends it.
assert.equal(currentStreak([s(0, 5), s(1, 5), s(2, 5)], 5, now), 3);
// A fully missed day breaks it.
assert.equal(currentStreak([s(0, 5), s(2, 5)], 5, now), 1);
// Below-goal day does not count.
assert.equal(currentStreak([s(1, 4)], 5, now), 0);
// Sessions on the same day add up.
assert.equal(currentStreak([s(1, 3), s(1, 3)], 5, now), 1);

assert.equal(weekStrip([s(0, 5)], 5, now).length, 7);
assert.equal(weekStrip([s(0, 5)], 5, now)[6].goalMet, true);
assert.equal(totalMinutes([s(0, 5), s(1, 10)]), 15);

// Revision: recall climbs boxes, forgetting resets, hesitation holds.
let st = initialState(now);
assert.equal(isDue(st, now), false);
assert.equal(isDue(st, now + DAY), true);
st = review(st, 'recalled', now + DAY);
assert.equal(st.box, 1);
st = review(st, 'hesitated', now + 3 * DAY);
assert.equal(st.box, 1);
st = review(st, 'forgot', now + 5 * DAY);
assert.equal(st.box, 0);

// Exercises: correct answer present, options unique, refuses when data is too thin.
const pool = ['a', 'b', 'c', 'd', 'e', 'f'].map((k) => ({ key: k, arabic: `ar-${k}`, meaning: `m-${k}` }));
const q = makeMcq(pool[0], pool, 'hard', mulberry32(1))!;
assert.equal(q.options.length, 5);
assert.equal(new Set(q.options).size, 5);
assert.equal(q.options[q.answerIndex], 'm-a');
assert.equal(makeMcq(pool[0], pool.slice(0, 2), 'easy', mulberry32(1)), null);

console.log('logic tests passed');

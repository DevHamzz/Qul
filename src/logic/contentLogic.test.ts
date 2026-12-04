import assert from 'node:assert/strict';
import { parseTajweed } from './tajweed.ts';
import { activeWordIndex, nextAyahToPlay, sleepRemainingMs } from './player.ts';

// Tajweed: splitting must not lose or alter any characters (synthetic Latin stand-ins for the test).
const segs = parseTajweed('ab<tajweed class=ghunnah>cd</tajweed>ef<span class=end>9</span>');
assert.deepEqual(segs, [{ text: 'ab' }, { text: 'cd', rule: 'ghunnah' }, { text: 'ef' }]);
assert.equal(segs.map((s) => s.text).join(''), 'abcdef');
// Both public class-name families map to one canonical rule; the end marker is dropped.
assert.deepEqual(parseTajweed('<span class="idgh_ghn">x</span>y<span class=end>1</span>'), [{ text: 'x', rule: 'idgham_ghunnah' }, { text: 'y' }]);
assert.deepEqual(parseTajweed('<tajweed class=idgham_ghunnah>x</tajweed>'), [{ text: 'x', rule: 'idgham_ghunnah' }]);
assert.deepEqual(parseTajweed('plain'), [{ text: 'plain' }]); // unknown/no markup degrades to plain

// Word highlight: segments are [wordIndex, startMs, endMs]; find the active one by time.
const seg: [number, number, number][] = [[1, 0, 400], [2, 400, 900], [3, 900, 1500]];
assert.equal(activeWordIndex(seg, 0), 1);
assert.equal(activeWordIndex(seg, 450), 2);
assert.equal(activeWordIndex(seg, 1499), 3);
assert.equal(activeWordIndex(seg, 2000), null);
assert.equal(activeWordIndex([], 100), null);

// Repeat a range: loop `repeat` times then stop (or loop forever when repeat = 0).
const range = { from: 3, to: 5, repeat: 2 };
assert.deepEqual(nextAyahToPlay(range, 3, 1), { ayah: 4, pass: 1 });
assert.deepEqual(nextAyahToPlay(range, 5, 1), { ayah: 3, pass: 2 });
assert.equal(nextAyahToPlay(range, 5, 2), null);
assert.deepEqual(nextAyahToPlay({ ...range, repeat: 0 }, 5, 7), { ayah: 3, pass: 8 });

// Sleep timer.
assert.equal(sleepRemainingMs(1000, 600_000, 1000 + 120_000), 480_000);
assert.equal(sleepRemainingMs(1000, 600_000, 1000 + 700_000), 0);

console.log('content logic tests passed');

// ── levels, calendar, cloze ──
import { LEVELS, suggestNextLevel } from './levels.ts';
import { lastDays, monthGrid } from './progress.ts';
import { gradeCloze, makeCloze, mulberry32 as rng } from './exercises.ts';
{
  const D = 86_400_000;
  const now2 = new Date(2026, 11, 15, 12).getTime();
  const day = (ago: number, min: number) => ({ startedAt: now2 - ago * D, seconds: min * 60, versesRead: 3 });
  const week = [0, 1, 2, 3, 4, 5, 6].map((i) => day(i, 5));
  assert.equal(suggestNextLevel(week, 5, now2), 10);              // 7 straight days → offer the next level
  assert.equal(suggestNextLevel(week.slice(1), 5, now2), null);   // a gap → no offer
  assert.equal(suggestNextLevel(week, 60, now2), null);           // already at the top
  assert.equal(LEVELS[0].minutes, 2);

  const grid = monthGrid([day(0, 5)], 5, 2026, 11, now2);         // Dec 2026 starts on a Tuesday
  assert.equal(grid.filter((c) => c === null).length, 1);
  assert.equal(grid.filter((c) => c).length, 31);
  assert.equal(grid.find((c) => c?.day === 15)!.goalMet, true);
  assert.equal(grid.find((c) => c?.day === 20)!.future, true);
  assert.equal(lastDays([day(0, 5)], 14, now2).length, 14);

  const words = ['a', 'b', 'c', 'd', 'e', 'f'];
  const pool = ['x', 'y', 'z', 'a'];
  for (const [lvl, n] of [['easy', 1], ['medium', 2], ['hard', 3], ['extreme', 3]] as const) {
    const c = makeCloze(words, pool, lvl, rng(7))!;
    assert.equal(c.blanks.length, n);
    assert.equal(new Set(c.blanks).size, n);
    for (const i of c.blanks) assert.ok(c.bank.includes(words[i]));
    assert.ok(!c.bank.includes('a') || c.blanks.some((i) => words[i] === 'a')); // pool word already in verse is never a distractor
  }
  const c = makeCloze(words, pool, 'medium', rng(3))!;
  assert.deepEqual(gradeCloze(c, c.blanks.map((i) => words[i])), [true, true]);
  assert.deepEqual(gradeCloze(c, [null, 'zzz']), [false, false]);
  assert.equal(makeCloze(['a', 'b'], pool, 'easy', rng(1)), null);
  console.log('levels/calendar/cloze tests passed');
}

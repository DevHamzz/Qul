/**
 * Vocabulary exercise generation. Works only on verified word data passed in
 * (Arabic + meaning from an imported dataset); it never invents words or meanings.
 */
export type Word = { key: string; arabic: string; meaning: string };
export type Mcq = { prompt: string; options: string[]; answerIndex: number; wordKey: string };

/** Deterministic PRNG so exercises are reproducible in tests. */
export function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const shuffle = <T,>(arr: T[], rnd: () => number) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/** Difficulty = number of options (easy 3, medium 4, hard 5). Distractors have distinct meanings. */
export function makeMcq(target: Word, pool: Word[], difficulty: 'easy' | 'medium' | 'hard', rnd: () => number): Mcq | null {
  const n = difficulty === 'easy' ? 3 : difficulty === 'medium' ? 4 : 5;
  const seen = new Set([target.meaning]);
  const distractors: string[] = [];
  for (const w of shuffle(pool, rnd)) {
    if (w.key !== target.key && !seen.has(w.meaning)) {
      seen.add(w.meaning);
      distractors.push(w.meaning);
      if (distractors.length === n - 1) break;
    }
  }
  if (distractors.length < n - 1) return null; // not enough verified data to build a fair question
  const options = shuffle([target.meaning, ...distractors], rnd);
  return { prompt: target.arabic, options, answerIndex: options.indexOf(target.meaning), wordKey: target.key };
}

export const grade = (q: Mcq, chosen: number) => chosen === q.answerIndex;

export type ClozeLevel = 'easy' | 'medium' | 'hard' | 'extreme';
export type Cloze = { words: string[]; blanks: number[]; bank: string[] };

/**
 * Fill-in-the-blank over a verse's real words. Blanks: easy 1, medium 2, hard 3, extreme half the verse.
 * The word bank holds every blanked word plus up to two distractors drawn from `pool` (other verified words).
 */
export function makeCloze(words: string[], pool: string[], level: ClozeLevel, rnd: () => number): Cloze | null {
  if (words.length < 3) return null;
  const want = level === 'easy' ? 1 : level === 'medium' ? 2 : level === 'hard' ? 3 : Math.ceil(words.length / 2);
  const count = Math.min(want, words.length - 1);
  const blanks = shuffle(words.map((_, i) => i), rnd).slice(0, count).sort((a, b) => a - b);
  const blanked = new Set(blanks.map((i) => words[i]));
  const distractors = shuffle([...new Set(pool)].filter((w) => !blanked.has(w) && !words.includes(w)), rnd).slice(0, 2);
  return { words, blanks, bank: shuffle([...blanks.map((i) => words[i]), ...distractors], rnd) };
}

/** answers[k] is the word placed in blank k (or null). Returns per-blank correctness. */
export const gradeCloze = (c: Cloze, answers: (string | null)[]) => c.blanks.map((wi, k) => answers[k] === c.words[wi]);

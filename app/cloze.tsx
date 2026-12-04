import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { getContent, getWordPool, getWords } from '@/data/content';
import { ClozeLevel, gradeCloze, makeCloze, mulberry32 } from '@/logic/exercises';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Chip } from '@/ui/Chip';
import { NotReady } from '@/ui/NotReady';
import { Screen } from '@/ui/Screen';
import { border, colors, MIN_TOUCH, radius, space, type } from '@/ui/theme';

const LEVELS: ClozeLevel[] = ['easy', 'medium', 'hard', 'extreme'];
const input = { borderWidth: border.width, borderColor: colors.ink, borderRadius: radius, backgroundColor: colors.white, padding: space.md, fontSize: 16, minHeight: 48, minWidth: 72 } as const;

/** Fill-in-the-blank test over a verse's real words, in four difficulty levels. */
export default function Cloze() {
  const router = useRouter();
  const [surah, setSurah] = useState('1');
  const [ayah, setAyah] = useState('1');
  const [level, setLevel] = useState<ClozeLevel>('easy');
  const [seed, setSeed] = useState(1);
  const [answers, setAnswers] = useState<(number | null)[]>([]); // indices into the word bank
  const [checked, setChecked] = useState(false);

  const s = Math.min(114, Math.max(1, Number(surah) || 1));
  const a = Math.max(1, Number(ayah) || 1);
  const installed = useQuery({ queryKey: ['content'], queryFn: async () => (await getContent()) !== null });
  const words = useQuery({ queryKey: ['cloze-words', s, a], queryFn: () => getWords(s, a), enabled: installed.data === true });
  const pool = useQuery({ queryKey: ['pool', s], queryFn: () => getWordPool(s), enabled: installed.data === true });

  const cloze = useMemo(
    () => (words.data?.length ? makeCloze(words.data.map((w) => w.text), (pool.data ?? []).map((p) => p.arabic), level, mulberry32(seed + a * 31 + s)) : null),
    [words.data, pool.data, level, seed],
  );
  useEffect(() => { setAnswers(cloze ? cloze.blanks.map(() => null) : []); setChecked(false); }, [cloze]);

  if (!installed.data) return <Screen title="Fill in the blanks"><NotReady feature="Fill-in-the-blank test" needs="installed word-by-word content" /></Screen>;

  const wordAt = (k: number) => (answers[k] == null || !cloze ? null : cloze.bank[answers[k]!]);
  const results = cloze && checked ? gradeCloze(cloze, cloze.blanks.map((_, k) => wordAt(k))) : null;
  const place = (bankIdx: number) => { const k = answers.indexOf(null); if (k >= 0 && !checked) setAnswers(answers.map((v, i) => (i === k ? bankIdx : v))); };

  return (
    <Screen title="Fill in the blanks" subtitle="Tap a word to place it, tap a blank to clear it.">
      <Card>
        <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap', alignItems: 'center' }}>
          <TextInput accessibilityLabel="Surah" keyboardType="number-pad" value={surah} onChangeText={setSurah} style={input} />
          <TextInput accessibilityLabel="Verse" keyboardType="number-pad" value={ayah} onChangeText={setAyah} style={input} />
        </View>
        <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap', marginTop: 8 }}>
          {LEVELS.map((l) => <Chip key={l} label={l} on={level === l} press={() => setLevel(l)} />)}
        </View>
      </Card>

      {words.data && !cloze && <Card tone="lavender"><Text style={type.body}>{words.data.length ? 'This verse is too short for a fair test. Try another.' : 'No word data for this verse in the installed content.'}</Text></Card>}

      {cloze && (
        <>
          <View style={{ backgroundColor: colors.white, borderWidth: 1, borderColor: colors.ink, borderRadius: radius, padding: space.lg }}>
            <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: space.md, alignItems: 'center' }}>
              {cloze.words.map((w, i) => {
                const k = cloze.blanks.indexOf(i);
                if (k < 0) return <Text key={i} style={{ fontSize: 30, color: colors.ink }}>{w}</Text>;
                const ok = results?.[k];
                return (
                  <Pressable key={i} accessibilityRole="button" accessibilityLabel={`Blank ${k + 1}`} disabled={checked}
                    onPress={() => setAnswers(answers.map((v, j) => (j === k ? null : v)))}
                    style={{ minHeight: MIN_TOUCH, minWidth: 72, alignItems: 'center', justifyContent: 'center', borderWidth: border.width, borderColor: colors.ink, borderRadius: radius, backgroundColor: ok === undefined ? colors.ivory : ok ? colors.turquoise : colors.lavender }}>
                    <Text style={{ fontSize: 26, color: colors.ink }}>{wordAt(k) ?? '____'}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: space.sm }}>
            {cloze.bank.map((w, i) => (
              <Pressable key={i} accessibilityRole="button" disabled={answers.includes(i) || checked} onPress={() => place(i)}
                style={{ minHeight: MIN_TOUCH, paddingHorizontal: space.md, justifyContent: 'center', borderWidth: border.width, borderColor: colors.ink, borderRadius: radius, backgroundColor: answers.includes(i) ? colors.ivory : colors.yellow, opacity: answers.includes(i) ? 0.4 : 1 }}>
                <Text style={{ fontSize: 24, color: colors.ink }}>{w}</Text>
              </Pressable>
            ))}
          </View>

          {results && (
            <Card tone={results.every(Boolean) ? 'turquoise' : 'lavender'}>
              <Text style={type.body}>{results.filter(Boolean).length} of {results.length} correct.</Text>
              {!results.every(Boolean) && <Text style={[type.small, { marginTop: 6 }]}>Answers: {cloze.blanks.map((i) => cloze.words[i]).join('، ')}</Text>}
            </Card>
          )}
          <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
            <Button label="Check" tone="yellow" disabled={checked || answers.some((x) => x === null)} onPress={() => setChecked(true)} />
            <Button label="Try again" tone="white" onPress={() => setSeed(seed + 1)} />
            <Button label="Next verse" tone="turquoise" onPress={() => setAyah(String(a + 1))} />
          </View>
        </>
      )}
      <Button label="Back" tone="white" onPress={() => router.back()} />
    </Screen>
  );
}

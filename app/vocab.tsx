import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { getContent, getWordPool, PoolWord } from '@/data/content';
import { getVocabStates, saveVocab } from '@/data/userDb';
import { grade, makeMcq, Mcq, mulberry32 } from '@/logic/exercises';
import { initialState, review } from '@/logic/revision';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { NotReady } from '@/ui/NotReady';
import { Screen } from '@/ui/Screen';
import { border, colors, radius, space, type } from '@/ui/theme';

type Level = 'easy' | 'medium' | 'hard';

export default function Vocab() {
  const router = useRouter();
  const qc = useQueryClient();
  const [surah, setSurah] = useState('1');
  const [level, setLevel] = useState<Level>('easy');
  const [q, setQ] = useState<{ mcq: Mcq; word: PoolWord } | null>(null);
  const [picked, setPicked] = useState<number | null>(null);

  const installed = useQuery({ queryKey: ['content'], queryFn: async () => (await getContent()) !== null });
  const surahNum = Math.min(114, Math.max(1, Number(surah) || 1));
  const pool = useQuery({ queryKey: ['pool', surahNum], queryFn: () => getWordPool(surahNum), enabled: installed.data === true });
  const states = useQuery({ queryKey: ['vocab-states'], queryFn: getVocabStates });
  const learned = [...(states.data?.values() ?? [])].filter((s) => s.box >= 2).length;

  const next = useCallback(() => {
    const words = pool.data ?? [];
    const st = states.data ?? new Map();
    const now = Date.now();
    // Unseen words first, then those due for review; words not yet due are skipped.
    const candidates = words.filter((w) => !st.get(w.key) || st.get(w.key)!.nextReviewAt <= now);
    const rnd = mulberry32(now);
    for (let tries = 0; tries < 20 && candidates.length; tries++) {
      const w = candidates[Math.floor(rnd() * candidates.length)];
      const mcq = makeMcq({ key: w.key, arabic: w.arabic, meaning: w.meaning }, words, level, rnd);
      if (mcq) { setQ({ mcq, word: w }); setPicked(null); return; }
    }
    setQ(null);
  }, [pool.data, states.data, level]);

  // states.isSuccess (not states.data) so answering a question doesn't reshuffle the next one mid-feedback.
  useEffect(() => { if (pool.data && states.isSuccess) next(); }, [pool.data, level, states.isSuccess]);

  const answer = async (i: number) => {
    if (!q || picked !== null) return;
    setPicked(i);
    const now = Date.now();
    const prev = states.data?.get(q.word.key) ?? initialState(now);
    const nextState = review(prev, grade(q.mcq, i) ? 'recalled' : 'forgot', now);
    await saveVocab(q.word.key, { box: nextState.box, nextReviewAt: nextState.nextReviewAt });
    qc.invalidateQueries({ queryKey: ['vocab-states'] });
  };

  if (!installed.data) return <Screen title="Vocabulary"><NotReady feature="Vocabulary practice" needs="installed word-by-word content" /></Screen>;

  return (
    <Screen title="Vocabulary" subtitle={`Words learned: ${learned}`}>
      <Card>
        <Text style={type.label}>Practise words from surah</Text>
        <TextInput accessibilityLabel="Surah number" keyboardType="number-pad" value={surah} onChangeText={setSurah}
          style={{ borderWidth: border.width, borderColor: colors.ink, borderRadius: radius, padding: space.md, fontSize: 16, minHeight: 48, marginVertical: 8, backgroundColor: colors.white }} />
        <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
          {(['easy', 'medium', 'hard'] as Level[]).map((l) => <Button key={l} label={l} tone={level === l ? 'yellow' : 'white'} onPress={() => setLevel(l)} />)}
        </View>
      </Card>

      {pool.data && !q && (
        <Card tone="lavender">
          <Text style={type.body}>{pool.data.length < 4 ? 'This surah has too little word-by-word meaning data for a fair question.' : 'Nothing due right now in this surah. Come back later or pick another.'}</Text>
        </Card>
      )}

      {q && (
        <Card tone="ivory">
          <Text style={[type.display, { textAlign: 'center', writingDirection: 'rtl', fontSize: 40, lineHeight: 72 }]}>{q.mcq.prompt}</Text>
          {q.mcq.options.map((o, i) => (
            <View key={i} style={{ marginTop: space.sm }}>
              <Button label={o} tone={picked === null ? 'white' : i === q.mcq.answerIndex ? 'turquoise' : i === picked ? 'lavender' : 'white'} onPress={() => answer(i)} />
            </View>
          ))}
          {picked !== null && (
            <View style={{ marginTop: space.md }}>
              <Text style={type.body}>{grade(q.mcq, picked) ? 'Correct.' : `Not quite: ${q.word.meaning}.`}{q.word.transliteration ? ` (${q.word.transliteration})` : ''}</Text>
              <Button label="Next word" onPress={next} />
            </View>
          )}
        </Card>
      )}
      <Button label="Back" tone="white" onPress={() => router.back()} />
    </Screen>
  );
}

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { getAyahs, getContent, listSurahs } from '@/data/content';
import { listMemorisation, MemStatus, recordRevision, setMemStatus } from '@/data/userDb';
import { initialState, Recall, review } from '@/logic/revision';
import { usePrefs } from '@/state/prefs';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { NotReady } from '@/ui/NotReady';
import { Screen } from '@/ui/Screen';
import { border, colors, radius, space, type } from '@/ui/theme';

const input = { borderWidth: border.width, borderColor: colors.ink, borderRadius: radius, backgroundColor: colors.white, padding: space.md, fontSize: 16, minHeight: 48, minWidth: 72 } as const;

export default function Memorise() {
  const router = useRouter();
  const qc = useQueryClient();
  const fontSize = usePrefs((s) => s.fontSize);
  const translationId = usePrefs((s) => s.translationId);
  const [surah, setSurah] = useState('1');
  const [from, setFrom] = useState('1');
  const [to, setTo] = useState('3');
  const [hidden, setHidden] = useState(false);
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [count, setCount] = useState(0);
  const [target, setTarget] = useState('10');
  const [err, setErr] = useState<string | null>(null);

  const installed = useQuery({ queryKey: ['content'], queryFn: async () => (await getContent()) !== null });
  const surahs = useQuery({ queryKey: ['surahs'], queryFn: listSurahs, enabled: installed.data === true });
  const s = Number(surah), f = Number(from), t = Number(to);
  const max = surahs.data?.find((x) => x.id === s)?.ayahCount ?? 0;
  const valid = Number.isInteger(s) && max > 0 && f >= 1 && t >= f && t <= max;
  const ayahs = useQuery({ queryKey: ['mem-ayahs', s, translationId], queryFn: () => getAyahs(s, translationId), enabled: installed.data === true && valid });
  const mem = useQuery({ queryKey: ['mem'], queryFn: () => listMemorisation() });
  const refresh = () => qc.invalidateQueries({ queryKey: ['mem'] });

  if (!installed.data) return <Screen title="Memorise"><NotReady feature="Memorisation" needs="installed Qur'an content" /></Screen>;

  const now = Date.now();
  const due = (mem.data ?? []).filter((m) => m.nextReviewAt !== null && m.nextReviewAt <= now);
  const inRange = (ayahs.data ?? []).filter((a) => a.ayahNumber >= f && a.ayahNumber <= t);

  const mark = async (status: MemStatus) => {
    if (!valid) return setErr(`Surah ${s || '?'} has ${max || '?'} verses; use a valid range.`);
    setErr(null);
    await setMemStatus(s, f, t, status, initialState(now).nextReviewAt);
    refresh();
  };
  const selfCheck = async (ayah: number, recall: Recall) => {
    const row = mem.data?.find((m) => m.surahId === s && m.ayahNumber === ayah);
    if (!row) return setErr('Mark this range as learning first, then check yourself.');
    const next = review({ box: row.box, nextReviewAt: row.nextReviewAt ?? now }, recall, now);
    await recordRevision(s, ayah, next.box, next.nextReviewAt);
    refresh();
  };

  return (
    <Screen title="Memorise" subtitle="You decide what's memorised. The app only schedules revision.">
      {due.length > 0 && (
        <Card tone="yellow">
          <Text style={type.label}>Due for revision</Text>
          <Text style={[type.body, { marginVertical: 6 }]}>{due.slice(0, 8).map((d) => `${d.surahId}:${d.ayahNumber}`).join(', ')}{due.length > 8 ? ` +${due.length - 8} more` : ''}</Text>
          <Button label="Revise first" tone="white" onPress={() => { setSurah(String(due[0].surahId)); setFrom(String(due[0].ayahNumber)); setTo(String(due[0].ayahNumber)); setHidden(true); }} />
        </Card>
      )}
      <Card>
        <Text style={type.label}>Choose a passage</Text>
        <View style={{ flexDirection: 'row', gap: space.sm, marginVertical: 8, flexWrap: 'wrap' }}>
          <TextInput accessibilityLabel="Surah" keyboardType="number-pad" placeholder="Surah" value={surah} onChangeText={setSurah} style={input} />
          <TextInput accessibilityLabel="From verse" keyboardType="number-pad" placeholder="From" value={from} onChangeText={setFrom} style={input} />
          <TextInput accessibilityLabel="To verse" keyboardType="number-pad" placeholder="To" value={to} onChangeText={setTo} style={input} />
        </View>
        {err ? <Text style={type.small}>{err}</Text> : null}
        <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
          <Button label="Learning" tone="turquoise" onPress={() => mark('learning')} />
          <Button label="Reviewing" tone="lavender" onPress={() => mark('reviewing')} />
          <Button label="Memorised" tone="yellow" onPress={() => mark('memorised')} />
        </View>
      </Card>

      <Card tone="ivory">
        <Text style={type.label}>Practice</Text>
        <View style={{ flexDirection: 'row', gap: space.sm, marginVertical: 8, flexWrap: 'wrap' }}>
          <Button label={hidden ? 'Show text' : 'Hide text'} tone="white" onPress={() => { setHidden(!hidden); setRevealed(new Set()); }} />
          <Button label="Listen & repeat" tone="turquoise" disabled={!valid} onPress={() => router.push(`/(tabs)/listen?surah=${s}&from=${f}&to=${t}&repeat=${Number(target) || 3}`)} />
        </View>
        <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center', flexWrap: 'wrap' }}>
          <Button label={`Repeat +1 (${count}/${target || '∞'})`} tone="white" onPress={() => setCount(count + 1)} />
          <TextInput accessibilityLabel="Repetition target" keyboardType="number-pad" value={target} onChangeText={setTarget} style={input} />
          <Button label="Reset" tone="white" onPress={() => setCount(0)} />
        </View>
        <Text style={[type.small, { marginTop: 8 }]}>The counter is only a practice aid. Reaching it does not mean the passage is memorised.</Text>
      </Card>

      {valid && inRange.map((a) => {
        const show = !hidden || revealed.has(a.ayahNumber);
        return (
          <View key={a.ayahNumber} style={{ backgroundColor: colors.white, borderWidth: 1, borderColor: colors.ink, borderRadius: radius, padding: space.lg }}>
            <Text style={type.label}>{s}:{a.ayahNumber}</Text>
            {show ? <Text style={{ fontSize, lineHeight: fontSize * 1.9, textAlign: 'right', writingDirection: 'rtl', color: colors.ink }}>{a.text}</Text>
              : <Text style={[type.body, { marginVertical: space.md }]}>Recite from memory, then reveal to check.</Text>}
            <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap', marginTop: 8 }}>
              {!show && <Button label="Reveal" tone="turquoise" onPress={() => setRevealed(new Set(revealed).add(a.ayahNumber))} />}
              {show && <>
                <Button label="Forgot" tone="white" onPress={() => selfCheck(a.ayahNumber, 'forgot')} />
                <Button label="Hesitated" tone="white" onPress={() => selfCheck(a.ayahNumber, 'hesitated')} />
                <Button label="Recalled" tone="yellow" onPress={() => selfCheck(a.ayahNumber, 'recalled')} />
              </>}
            </View>
          </View>
        );
      })}
      <Button label="Back" tone="white" onPress={() => router.back()} />
    </Screen>
  );
}

import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { getContent, getWords, listReciters } from '@/data/content';
import * as player from '@/features/audioService';
import { useAudio } from '@/features/audioService';
import { PLAYBACK_SPEEDS } from '@/logic/player';
import { usePrefs } from '@/state/prefs';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { NotReady } from '@/ui/NotReady';
import { ProgressBar } from '@/ui/ProgressBar';
import { Screen } from '@/ui/Screen';
import { border, colors, MIN_TOUCH, radius, space, type } from '@/ui/theme';

const fmt = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
const input = { borderWidth: border.width, borderColor: colors.ink, borderRadius: radius, backgroundColor: colors.white, padding: space.md, fontSize: 16, minHeight: 48, minWidth: 72 } as const;

const Chip = ({ label, on, press }: { label: string; on: boolean; press: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={press}
    style={{ minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, paddingHorizontal: space.md, justifyContent: 'center', alignItems: 'center', borderWidth: border.width, borderColor: colors.ink, borderRadius: radius, backgroundColor: on ? colors.yellow : colors.white }}>
    <Text style={type.label}>{label}</Text>
  </Pressable>
);

export default function Listen() {
  const prefs = usePrefs();
  const params = useLocalSearchParams<{ surah?: string; from?: string; to?: string; repeat?: string }>();
  const a = useAudio();
  const [surah, setSurah] = useState(params.surah ?? '1');
  const [from, setFrom] = useState(params.from ?? '');
  const [to, setTo] = useState(params.to ?? '');
  const [repeat, setRepeat] = useState(params.repeat ?? '3');
  const [now, setNow] = useState(Date.now());

  const installed = useQuery({ queryKey: ['content'], queryFn: async () => (await getContent()) !== null });
  const reciters = useQuery({ queryKey: ['reciters'], queryFn: listReciters, enabled: installed.data === true });
  const reciterId = prefs.reciterId ?? reciters.data?.[0]?.id ?? null;
  const loadedSurah = a.surahId;
  const words = useQuery({ queryKey: ['words', loadedSurah, a.currentAyah], queryFn: () => getWords(loadedSurah!, a.currentAyah!), enabled: !!loadedSurah && !!a.currentAyah && installed.data === true });

  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);

  if (installed.isLoading) return <Screen title="Listen"><Text style={type.body}>Loading…</Text></Screen>;
  if (!installed.data || !reciters.data?.length) {
    return (
      <Screen title="Listen" subtitle="Reciters, repeat and read-along.">
        <NotReady feature="Audio player" needs="installed content with at least one licensed reciter (tools/ingest/fetch-audio.ts)" />
      </Screen>
    );
  }

  const surahNum = Math.min(114, Math.max(1, Number(surah) || 1));
  const applyRange = () => {
    const f = Number(from), t = Number(to), r = Number(repeat);
    if (!f || !t || t < f) return player.setRange(null);
    player.setRange({ from: f, to: t, repeat: Number.isFinite(r) && r > 0 ? r : 0 });
  };

  return (
    <Screen title="Listen" subtitle="Streams while you're online. Downloads need a licence check first.">
      <Card>
        <Text style={type.label}>Reciter</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: 8 }}>
          {reciters.data.map((r) => <Chip key={r.id} label={r.name} on={r.id === reciterId} press={() => prefs.update({ reciterId: r.id })} />)}
        </View>
        <Text style={[type.label, { marginTop: space.md }]}>Surah (1–114)</Text>
        <View style={{ flexDirection: 'row', gap: space.sm, marginTop: 8, alignItems: 'center' }}>
          <TextInput accessibilityLabel="Surah number" keyboardType="number-pad" value={surah} onChangeText={setSurah} style={input} />
          <Button label={a.loading ? 'Loading…' : 'Load'} tone="turquoise" disabled={a.loading || reciterId == null} onPress={() => reciterId != null && player.load(reciterId, surahNum, reciters.data?.find((r) => r.id === reciterId)?.name)} />
        </View>
        {a.error ? <Text style={[type.small, { marginTop: 8 }]}>{a.error}</Text> : null}
      </Card>

      {a.surahId != null && (
        <>
          <Card tone="turquoise">
            <Text style={type.label}>Now playing · surah {a.surahId}{a.currentAyah ? `, verse ${a.currentAyah}` : ''}</Text>
            <View style={{ marginVertical: space.md }}><ProgressBar value={a.durationMs ? a.positionMs / a.durationMs : 0} tone="yellow" /></View>
            <Text style={type.small}>{fmt(a.positionMs)} / {fmt(a.durationMs)}</Text>
            <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.md, flexWrap: 'wrap' }}>
              <Button label="Prev verse" tone="white" onPress={() => player.seekToAyah(-1)} />
              <Button label={a.playing ? 'Pause' : 'Play'} tone="yellow" onPress={() => (a.playing ? player.pause() : player.play())} />
              <Button label="Next verse" tone="white" onPress={() => player.seekToAyah(1)} />
            </View>
          </Card>

          {words.data && words.data.length > 0 && (
            <View style={{ backgroundColor: colors.white, borderWidth: 1, borderColor: colors.ink, borderRadius: radius, padding: space.lg }}>
              <Text style={{ fontSize: prefs.fontSize, lineHeight: prefs.fontSize * 1.9, textAlign: 'right', writingDirection: 'rtl', color: colors.ink }}>
                {words.data.map((w) => (
                  <Text key={w.position} style={a.currentWord === w.position ? { backgroundColor: colors.yellow } : undefined}>{w.text} </Text>
                ))}
              </Text>
            </View>
          )}

          <Card>
            <Text style={type.label}>Speed</Text>
            <View style={{ flexDirection: 'row', gap: space.sm, marginTop: 8, flexWrap: 'wrap' }}>
              {PLAYBACK_SPEEDS.map((s) => <Chip key={s} label={`${s}×`} on={a.rate === s} press={() => player.setRate(s)} />)}
            </View>
            <Text style={[type.label, { marginTop: space.md }]}>Repeat verses</Text>
            <View style={{ flexDirection: 'row', gap: space.sm, marginTop: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <TextInput accessibilityLabel="From verse" keyboardType="number-pad" placeholder="From" value={from} onChangeText={setFrom} style={input} />
              <TextInput accessibilityLabel="To verse" keyboardType="number-pad" placeholder="To" value={to} onChangeText={setTo} style={input} />
              <TextInput accessibilityLabel="Times, 0 for endless" keyboardType="number-pad" placeholder="Times" value={repeat} onChangeText={setRepeat} style={input} />
            </View>
            <View style={{ flexDirection: 'row', gap: space.sm, marginTop: 8 }}>
              <Button label="Set repeat" tone="turquoise" onPress={applyRange} />
              <Button label="Clear" tone="white" onPress={() => { setFrom(''); setTo(''); player.setRange(null); }} />
            </View>
            {a.range ? <Text style={[type.small, { marginTop: 8 }]}>Repeating {a.range.from}–{a.range.to}, pass {a.pass}{a.range.repeat ? ` of ${a.range.repeat}` : ' (endless)'}</Text> : null}
            <Text style={[type.label, { marginTop: space.md }]}>Sleep timer</Text>
            <View style={{ flexDirection: 'row', gap: space.sm, marginTop: 8, flexWrap: 'wrap' }}>
              {[15, 30, 60].map((m) => <Chip key={m} label={`${m} min`} on={false} press={() => player.startSleep(m)} />)}
              {a.sleepEndsAt ? <Button label="Cancel timer" tone="white" onPress={player.cancelSleep} /> : null}
            </View>
            {a.sleepEndsAt ? <Text style={[type.small, { marginTop: 8 }]}>Stops in {fmt(Math.max(0, a.sleepEndsAt - now))}</Text> : null}
          </Card>
          <Text style={type.small}>Lock-screen controls and Android background playback are not included yet.</Text>
        </>
      )}
    </Screen>
  );
}

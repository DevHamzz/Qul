import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';
import { getTafsir, listSources } from '@/data/content';
import { htmlToParagraphs } from '@/logic/text';
import { usePrefs } from '@/state/prefs';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Chip } from '@/ui/Chip';
import { NotReady } from '@/ui/NotReady';
import { Screen } from '@/ui/Screen';
import { type } from '@/ui/theme';

/** Shows tafsir text exactly as shipped by its source, with the source named. Nothing here is generated. */
export default function Tafsir() {
  const { surah, ayah } = useLocalSearchParams<{ surah: string; ayah: string }>();
  const router = useRouter();
  const surahId = Number(surah), ayahNumber = Number(ayah);
  const tafsirId = usePrefs((s) => s.tafsirId);
  const update = usePrefs((s) => s.update);
  const sources = useQuery({ queryKey: ['tafsirSources'], queryFn: () => listSources('tafsir') });
  const current = sources.data?.find((s) => s.id === tafsirId) ?? sources.data?.[0];
  const entry = useQuery({ queryKey: ['tafsir', current?.id, surahId, ayahNumber], queryFn: () => getTafsir(current!.id, surahId, ayahNumber), enabled: !!current });

  return (
    <Screen title="Tafsir" subtitle={`Surah ${surahId}, verse ${ayahNumber}`}>
      {sources.data && sources.data.length === 0 && (
        <NotReady feature="Tafsir" needs="a tafsir resource whose licence allows offline use (see docs/SETUP.md, option B). Nothing is generated." />
      )}
      {sources.data && sources.data.length > 1 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {sources.data.map((s) => <Chip key={s.id} label={s.name} on={s.id === current?.id} press={() => update({ tafsirId: s.id })} />)}
        </View>
      )}
      {current && entry.data === null && <Text style={type.body}>This source has no entry for this verse.</Text>}
      {current && entry.data && (
        <Card tone="ivory">
          {entry.data.fromAyah !== entry.data.toAyah && <Text style={type.small}>Covers verses {entry.data.fromAyah}–{entry.data.toAyah}</Text>}
          {htmlToParagraphs(entry.data.text).map((p, i) => <Text key={i} style={[type.body, { marginTop: 8 }]}>{p}</Text>)}
          <Text style={[type.small, { marginTop: 12 }]}>{current.name} · {current.attribution}</Text>
        </Card>
      )}
      <Button label="Back" tone="white" onPress={() => router.back()} />
    </Screen>
  );
}

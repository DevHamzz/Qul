import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { Pressable, Text } from 'react-native';
import { getRangeAyahs } from '@/data/content';
import { usePrefs } from '@/state/prefs';
import { Button } from '@/ui/Button';
import { Screen } from '@/ui/Screen';
import { border, colors, radius, space, type } from '@/ui/theme';

/** Calm reading list for one Juz or page: plain Arabic, optional translation, no decoration inside the text. */
export default function Range() {
  const { kind, n } = useLocalSearchParams<{ kind: 'juz' | 'page'; n: string }>();
  const router = useRouter();
  const prefs = usePrefs();
  const num = Number(n);
  const rows = useQuery({ queryKey: ['range', kind, num, prefs.translationId], queryFn: () => getRangeAyahs(kind, num, prefs.translationId) });
  const nav = (d: number) => router.replace(`/range?kind=${kind}&n=${num + d}`);

  return (
    <Screen title={kind === 'juz' ? `Juz ${num}` : `Page ${num}`}>
      {rows.data?.map((r) => (
        <Pressable key={`${r.surahId}:${r.ayahNumber}`} accessibilityRole="button" accessibilityLabel={`Open ${r.surahId}:${r.ayahNumber}`} onPress={() => router.push(`/surah/${r.surahId}?ayah=${r.ayahNumber}`)}
          style={{ backgroundColor: colors.white, borderWidth: border.width, borderColor: colors.ink, borderRadius: radius, padding: space.md, gap: 6 }}>
          <Text style={type.small}>{r.surahId}:{r.ayahNumber}</Text>
          <Text style={{ fontSize: prefs.fontSize, lineHeight: prefs.fontSize * 1.9, textAlign: 'right', writingDirection: 'rtl', color: colors.ink }}>{r.text}</Text>
          {prefs.showTranslation && r.translation ? <Text style={type.body}>{r.translation.replace(/<[^>]+>/g, '')}</Text> : null}
        </Pressable>
      ))}
      {rows.data?.length === 0 && <Text style={type.body}>Nothing found for this {kind}.</Text>}
      <Button label={`Previous ${kind}`} tone="white" disabled={num <= 1} onPress={() => nav(-1)} />
      <Button label={`Next ${kind}`} tone="white" disabled={kind === 'juz' ? num >= 30 : num >= 604} onPress={() => nav(1)} />
    </Screen>
  );
}

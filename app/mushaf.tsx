import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getMushafPage, listSurahs, mushafPageCount } from '@/data/content';
import { usePrefs } from '@/state/prefs';
import { Button } from '@/ui/Button';
import { NotReady } from '@/ui/NotReady';
import { colors, READER_THEMES, space, type } from '@/ui/theme';

/**
 * Line-by-line page, following the mushaf layout the content was built with. Each line is the script's own
 * words, shrunk to fit one row. Without that mushaf's own font the glyphs differ from print, so this is a
 * line-faithful reading view, not a facsimile.
 */
export default function Mushaf() {
  const { page } = useLocalSearchParams<{ page?: string }>();
  const router = useRouter();
  const theme = READER_THEMES[usePrefs((s) => s.readerTheme)];
  const n = Math.max(1, Number(page) || 1);
  const total = useQuery({ queryKey: ['mushafCount'], queryFn: mushafPageCount });
  const lines = useQuery({ queryKey: ['mushaf', n], queryFn: () => getMushafPage(n), enabled: (total.data ?? 0) > 0 });
  const surahs = useQuery({ queryKey: ['surahs'], queryFn: listSurahs });
  const name = (id: number | null) => surahs.data?.find((s) => s.id === id)?.nameArabic ?? (id ? `Surah ${id}` : '');
  const go = (d: number) => router.replace(`/mushaf?page=${n + d}`);

  if (total.data === 0) {
    return <SafeAreaView style={{ flex: 1, backgroundColor: colors.ivory, padding: space.lg, gap: space.md }}>
      <NotReady feature="Mushaf page view" needs="a mushaf-layout resource built into the content (map-qul.ts --mushaf, see docs/SETUP.md)" />
      <Button label="Back" tone="white" onPress={() => router.back()} />
    </SafeAreaView>;
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }}>
      <Text accessibilityRole="header" style={[type.label, { textAlign: 'center', padding: space.sm, color: theme.fg }]}>Page {n}{total.data ? ` of ${total.data}` : ''}</Text>
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.md, paddingBottom: space.lg }}>
        {/* The reading surface stays calm: no borders, shadows or colour blocks inside it. */}
        {lines.data?.map((l) => (
          <View key={l.line} style={{ paddingVertical: 4 }}>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}
              style={{ fontSize: 26, color: theme.fg, writingDirection: 'rtl', textAlign: l.centered || l.type !== 'ayah' ? 'center' : 'justify' }}>
              {l.type === 'surah_name' ? name(l.surahId) : l.type === 'basmallah' ? '﷽' : l.text}
            </Text>
          </View>
        ))}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: space.md, padding: space.md }}>
        <View style={{ flex: 1 }}><Button label="Previous" tone="white" disabled={n <= 1} onPress={() => go(-1)} /></View>
        <View style={{ flex: 1 }}><Button label="Next" tone="white" disabled={!!total.data && n >= total.data} onPress={() => go(1)} /></View>
      </View>
    </SafeAreaView>
  );
}

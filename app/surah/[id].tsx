import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, Share, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AyahView, getAyahs, getWordsBySurah, listSources, listSurahs } from '@/data/content';
import { addSession, bookmarkedAyahs, listSessions, toggleBookmark } from '@/data/userDb';
import { dayKey, minutesByDay } from '@/logic/progress';
import { parseTajweed, RULE_COLORS } from '@/logic/tajweed';
import { usePrefs } from '@/state/prefs';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { ProgressBar } from '@/ui/ProgressBar';
import { border, colors, MIN_TOUCH, radius, READER_THEMES, ReaderTheme, space, type } from '@/ui/theme';

const NEXT_THEME: Record<ReaderTheme, ReaderTheme> = { light: 'sepia', sepia: 'dark', dark: 'light' };

/** Calm reading surface: no shadows, one thin border, generous line height. The loud styling stays on the controls around it. */
function Arabic({ a, size, tajweed, fg }: { a: AyahView; size: number; tajweed: boolean; fg: string }) {
  const style = { fontSize: size, lineHeight: size * 1.9, textAlign: 'right' as const, writingDirection: 'rtl' as const, color: fg };
  if (tajweed && a.tajweed) {
    return (
      <Text style={style}>
        {parseTajweed(a.tajweed).map((s, i) => (
          <Text key={i} style={s.rule && RULE_COLORS[s.rule] ? { color: RULE_COLORS[s.rule].color } : undefined}>{s.text}</Text>
        ))}
      </Text>
    );
  }
  return <Text style={style}>{a.text}</Text>;
}

export default function Reader() {
  const { id, ayah } = useLocalSearchParams<{ id: string; ayah?: string }>();
  const surahId = Number(id);
  const router = useRouter();
  const qc = useQueryClient();
  const prefs = usePrefs();
  const theme = READER_THEMES[prefs.readerTheme];
  const listRef = useRef<FlatList<AyahView>>(null);

  const ayahs = useQuery({ queryKey: ['ayahs', surahId, prefs.translationId], queryFn: () => getAyahs(surahId, prefs.translationId) });
  const sources = useQuery({ queryKey: ['sources', 'translation'], queryFn: () => listSources('translation') });
  const surahs = useQuery({ queryKey: ['surahs'], queryFn: listSurahs });
  const marks = useQuery({ queryKey: ['marks', surahId], queryFn: () => bookmarkedAyahs(surahId) });
  const words = useQuery({ queryKey: ['words-by-surah', surahId], queryFn: () => getWordsBySurah(surahId), enabled: prefs.showWords });
  const sessions = useQuery({ queryKey: ['sessions'], queryFn: listSessions });
  const mark = useMutation({ mutationFn: (n: number) => toggleBookmark(surahId, n), onSuccess: () => { qc.invalidateQueries({ queryKey: ['marks', surahId] }); qc.invalidateQueries({ queryKey: ['bookmarks'] }); } });

  const surah = surahs.data?.find((s) => s.id === surahId);
  const source = sources.data?.find((s) => s.id === prefs.translationId);
  const hasTajweed = !!ayahs.data?.some((a) => a.tajweed);
  const hasTranslation = !!ayahs.data?.some((a) => a.translation);
  const tajweedBlocked = prefs.readerTheme === 'dark' || prefs.showWords;

  // Reading-session tracking: counts verses that were actually on screen.
  const viewed = useRef(new Set<number>()).current;
  const startedAt = useRef(Date.now()).current;
  const [tick, setTick] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setTick(Date.now()), 15_000); return () => clearInterval(t); }, []);
  const onViewable = useRef(({ viewableItems }: { viewableItems: { item: AyahView }[] }) => {
    let max = 0;
    for (const v of viewableItems) { viewed.add(v.item.ayahNumber); max = Math.max(max, v.item.ayahNumber); }
    if (max) usePrefs.getState().update({ lastRead: { surahId, ayahNumber: max } });
  }).current;
  const viewability = useRef({ itemVisiblePercentThreshold: 60 }).current;
  useEffect(() => () => {
    const seconds = Math.round((Date.now() - startedAt) / 1000);
    if (seconds >= 5 && viewed.size > 0) addSession({ startedAt, seconds, versesRead: viewed.size }).then(() => qc.invalidateQueries({ queryKey: ['sessions'] })).catch(() => {});
  }, []);

  useEffect(() => {
    if (ayahs.data && ayah) setTimeout(() => listRef.current?.scrollToIndex({ index: Math.max(0, Number(ayah) - 1), animated: false }), 100);
  }, [ayahs.data, ayah]);

  const todayMinutes = (minutesByDay(sessions.data ?? []).get(dayKey(tick)) ?? 0) + (tick - startedAt) / 60_000;

  const legend = useMemo(() => {
    if (!prefs.showTajweed || tajweedBlocked || !ayahs.data) return [];
    const seen = new Set<string>();
    for (const a of ayahs.data) if (a.tajweed) parseTajweed(a.tajweed).forEach((s) => s.rule && RULE_COLORS[s.rule] && seen.add(s.rule));
    return [...seen].map((r) => RULE_COLORS[r]);
  }, [ayahs.data, prefs.showTajweed, tajweedBlocked]);

  const share = (a: AyahView) =>
    Share.share({ message: `${a.text}\n\n${a.translation ?? ''}\n\n— ${surah?.nameSimple ?? `Surah ${surahId}`} ${surahId}:${a.ayahNumber}${source ? ` · ${source.attribution}` : ''}` });

  const header = (
    <View style={{ gap: space.md, marginBottom: space.lg }}>
      <Text accessibilityRole="header" style={type.display}>{surah?.nameSimple ?? `Surah ${surahId}`}</Text>
      {surah?.nameArabic ? <Text style={[type.title, { textAlign: 'right', writingDirection: 'rtl' }]}>{surah.nameArabic}</Text> : null}
      <Card tone="turquoise">
        <Text style={type.label}>Today · {Math.floor(todayMinutes)} of {prefs.dailyGoalMinutes} min · {viewed.size} verses this session</Text>
        <View style={{ marginTop: 8 }}><ProgressBar value={todayMinutes / prefs.dailyGoalMinutes} tone="yellow" /></View>
      </Card>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        <Button label="A−" tone="white" onPress={() => prefs.update({ fontSize: Math.max(20, prefs.fontSize - 2) })} />
        <Button label="A+" tone="white" onPress={() => prefs.update({ fontSize: Math.min(48, prefs.fontSize + 2) })} />
        <Button label={`Theme: ${theme.name}`} tone="white" onPress={() => prefs.update({ readerTheme: NEXT_THEME[prefs.readerTheme] })} />
        <Button label={prefs.showTranslation ? 'Translation on' : 'Translation off'} tone="turquoise" onPress={() => prefs.update({ showTranslation: !prefs.showTranslation })} />
        <Button label={prefs.showWords ? 'Word by word on' : 'Word by word off'} tone="yellow" onPress={() => prefs.update({ showWords: !prefs.showWords })} />
        <Button label={prefs.showTajweed && !tajweedBlocked ? 'Tajweed on' : 'Tajweed off'} tone="lavender" disabled={!hasTajweed || tajweedBlocked} onPress={() => prefs.update({ showTajweed: !prefs.showTajweed })} />
      </View>
      {!hasTajweed && <Text style={type.small}>Tajweed colours aren't in the installed content.</Text>}
      {hasTajweed && tajweedBlocked && <Text style={type.small}>Tajweed colours are designed for light and sepia pages, and show the whole verse (not word by word).</Text>}
      {prefs.showWords && words.data && words.data.size === 0 && <Text style={type.small}>No word-by-word data in the installed content.</Text>}
      {sources.data && sources.data.length > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {sources.data.map((s) => (
            <Pressable key={s.id} accessibilityRole="button" accessibilityState={{ selected: s.id === prefs.translationId }} onPress={() => prefs.update({ translationId: s.id })}
              style={{ minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: space.md, borderWidth: border.width, borderColor: colors.ink, borderRadius: radius, backgroundColor: s.id === prefs.translationId ? colors.yellow : colors.white }}>
              <Text style={type.small}>{s.name}</Text>
            </Pressable>
          ))}
        </View>
      )}
      {prefs.showTranslation && !hasTranslation && <Text style={type.small}>{sources.data?.length ? 'Pick a translation above.' : 'No translation is installed.'}</Text>}
      {legend.length > 0 && (
        <Card tone="ivory">
          <Text style={type.label}>Tajweed key</Text>
          {legend.map((l) => <Text key={l.label} style={[type.small, { color: l.color, fontWeight: '800', marginTop: 4 }]}>{'■'} {l.label}</Text>)}
        </Card>
      )}
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.ivory }}>
      <View style={{ padding: space.lg, paddingBottom: 0, alignItems: 'flex-start' }}>
        <Button label="Back" tone="white" onPress={() => router.back()} />
      </View>
      {ayahs.isLoading ? (
        <Text style={[type.body, { padding: space.lg }]}>Loading…</Text>
      ) : ayahs.error || !ayahs.data?.length ? (
        <Card tone="lavender" style={{ margin: space.lg }}><Text style={type.body}>Couldn't load this surah from the installed content.</Text></Card>
      ) : (
        <FlatList
          ref={listRef}
          data={ayahs.data}
          keyExtractor={(a) => String(a.ayahNumber)}
          extraData={[prefs.fontSize, prefs.showTajweed, prefs.showTranslation, prefs.showWords, prefs.readerTheme, marks.data, words.data, tick]}
          ListHeaderComponent={header}
          contentContainerStyle={{ padding: space.lg, paddingBottom: 80, maxWidth: 720, width: '100%', alignSelf: 'center' }}
          onViewableItemsChanged={onViewable}
          viewabilityConfig={viewability}
          onScrollToIndexFailed={(i) => listRef.current?.scrollToOffset({ offset: i.averageItemLength * i.index, animated: false })}
          ListFooterComponent={source ? <Text style={[type.small, { marginTop: space.lg }]}>Translation: {source.attribution} ({source.licence})</Text> : null}
          renderItem={({ item: a }) => {
            const saved = marks.data?.has(a.ayahNumber);
            const ws = prefs.showWords ? words.data?.get(a.ayahNumber) : undefined;
            return (
              <View style={{ backgroundColor: theme.bg, borderWidth: 1, borderColor: colors.ink, borderRadius: radius, padding: space.lg, marginBottom: space.md }}>
                <Text style={[type.label, { color: theme.fg }]}>{surahId}:{a.ayahNumber}</Text>
                {ws && ws.length ? (
                  <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: space.md, marginTop: space.sm }}>
                    {ws.map((w) => (
                      <View key={w.position} style={{ alignItems: 'center', minWidth: 44 }}>
                        <Text style={{ fontSize: prefs.fontSize * 0.85, lineHeight: prefs.fontSize * 1.6, color: theme.fg, writingDirection: 'rtl' }}>{w.text}</Text>
                        {w.meaning ? <Text style={{ fontSize: 12, color: theme.fg, textAlign: 'center' }}>{w.meaning}</Text> : null}
                      </View>
                    ))}
                  </View>
                ) : (
                  <Arabic a={a} size={prefs.fontSize} tajweed={prefs.showTajweed && !tajweedBlocked} fg={theme.fg} />
                )}
                {prefs.showTranslation && a.translation ? <Text style={[type.body, { marginTop: space.md, color: theme.fg }]}>{a.translation}</Text> : null}
                <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.md }}>
                  <Button label={saved ? 'Saved' : 'Save'} tone={saved ? 'yellow' : 'white'} onPress={() => mark.mutate(a.ayahNumber)} />
                  <Button label="Share" tone="white" onPress={() => share(a)} />
                  <Button label="Tafsir" tone="white" onPress={() => router.push(`/tafsir?surah=${surahId}&ayah=${a.ayahNumber}`)} />
                </View>
              </View>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

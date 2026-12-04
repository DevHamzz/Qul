import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, Text, TextInput } from 'react-native';
import { getContent, installContent, listSurahs, search } from '@/data/content';
import { usePrefs } from '@/state/prefs';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { NotReady } from '@/ui/NotReady';
import { Screen } from '@/ui/Screen';
import { border, colors, MIN_TOUCH, radius, space, type } from '@/ui/theme';

export default function Read() {
  const router = useRouter();
  const qc = useQueryClient();
  const prefs = usePrefs();
  const [q, setQ] = useState('');
  const url = process.env.EXPO_PUBLIC_CONTENT_URL;

  const installed = useQuery({ queryKey: ['content'], queryFn: async () => (await getContent()) !== null });
  const surahs = useQuery({ queryKey: ['surahs'], queryFn: listSurahs, enabled: installed.data === true });
  const hits = useQuery({ queryKey: ['search', q, prefs.translationId], queryFn: () => search(q, prefs.translationId), enabled: installed.data === true && q.trim().length >= 3 });
  const install = useMutation({ mutationFn: () => installContent(url!, process.env.EXPO_PUBLIC_CONTENT_MD5), onSuccess: () => qc.invalidateQueries() });

  const open = (surah: number, ayah?: number) => router.push(ayah ? `/surah/${surah}?ayah=${ayah}` : `/surah/${surah}`);

  if (installed.isLoading) return <Screen title="Read"><Text style={type.body}>Loading…</Text></Screen>;

  if (!installed.data) {
    return (
      <Screen title="Read" subtitle="Surah, Juz and page.">
        {url ? (
          <Card tone="turquoise">
            <Text style={type.title}>Download the Qur'an</Text>
            <Text style={[type.body, { marginVertical: 8 }]}>One download, then reading works offline. The Arabic text is checked against an integrity hash.</Text>
            {install.error ? <Text style={[type.small, { marginBottom: 8 }]}>{(install.error as Error).message}</Text> : null}
            <Button label={install.isPending ? 'Downloading…' : 'Download'} disabled={install.isPending} onPress={() => install.mutate()} />
          </Card>
        ) : (
          <NotReady feature="Qur'an content" needs="a built content bundle (tools/ingest/build-db.ts) hosted at EXPO_PUBLIC_CONTENT_URL" />
        )}
      </Screen>
    );
  }

  const term = q.trim().toLowerCase();
  const list = (surahs.data ?? []).filter((s) => !term || String(s.id) === term || s.nameSimple?.toLowerCase().includes(term) || s.nameArabic?.includes(q.trim()));

  return (
    <Screen title="Read" subtitle="Surah, verse or translation search.">
      {prefs.lastRead && (
        <Card tone="yellow">
          <Text style={type.label}>Continue reading</Text>
          <Text style={[type.title, { marginVertical: 6 }]}>Surah {prefs.lastRead.surahId}, verse {prefs.lastRead.ayahNumber}</Text>
          <Button label="Continue" tone="white" onPress={() => open(prefs.lastRead!.surahId, prefs.lastRead!.ayahNumber)} />
        </Card>
      )}
      <Button label="Browse by Juz or page" tone="turquoise" onPress={() => router.push('/browse')} />
      <Button label="My bookmarks" tone="lavender" onPress={() => router.push('/bookmarks')} />
      <TextInput accessibilityLabel="Search surahs or verses" placeholder="Surah name, number, 2:255, or a word" value={q} onChangeText={setQ}
        style={{ borderWidth: border.width, borderColor: colors.ink, borderRadius: radius, backgroundColor: colors.white, padding: space.md, fontSize: 16, minHeight: 48 }} />
      {q.trim().length >= 3 && hits.data?.map((h) => (
        <Pressable key={`${h.surahId}:${h.ayahNumber}`} accessibilityRole="button" onPress={() => open(h.surahId, h.ayahNumber)}>
          <Card tone="ivory"><Text style={type.label}>{h.surahId}:{h.ayahNumber}</Text><Text style={type.body} numberOfLines={3}>{h.text}</Text></Card>
        </Pressable>
      ))}
      {q.trim().length >= 3 && hits.data?.length === 0 && <Text style={type.small}>No verses found. Searching words needs a translation selected in the reader.</Text>}
      {list.map((s) => (
        <Pressable key={s.id} accessibilityRole="button" accessibilityLabel={`Surah ${s.id} ${s.nameSimple ?? ''}`} onPress={() => open(s.id)}
          style={{ minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: space.md, backgroundColor: colors.white, borderWidth: border.width, borderColor: colors.ink, borderRadius: radius }}>
          <Text style={type.body}>{s.id}. {s.nameSimple ?? `Surah ${s.id}`}</Text>
          <Text style={type.small}>{s.nameArabic ?? ''} · {s.ayahCount}</Text>
        </Pressable>
      ))}
    </Screen>
  );
}

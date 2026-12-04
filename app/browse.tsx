import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { listRangeStarts, mushafPageCount } from '@/data/content';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Chip } from '@/ui/Chip';
import { NotReady } from '@/ui/NotReady';
import { Screen } from '@/ui/Screen';
import { border, colors, MIN_TOUCH, radius, space, type } from '@/ui/theme';

export default function Browse() {
  const router = useRouter();
  const [kind, setKind] = useState<'juz' | 'page'>('juz');
  const [pageInput, setPageInput] = useState('');
  const starts = useQuery({ queryKey: ['starts', kind], queryFn: () => listRangeStarts(kind) });
  const open = (n: number) => router.push(`/range?kind=${kind}&n=${n}`);
  const mushafPages = useQuery({ queryKey: ['mushafCount'], queryFn: mushafPageCount });
  const pageN = Number(pageInput);

  return (
    <Screen title="Browse" subtitle="By Juz or by page.">
      <Card tone="ivory" >
        <Text style={type.body}>Pages follow the page numbers in the Arabic script this app was built with. The list view is plain text; the Mushaf page view (when built into the content) follows the printed line layout.</Text>
      </Card>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip label="Juz" on={kind === 'juz'} press={() => setKind('juz')} />
        <Chip label="Page" on={kind === 'page'} press={() => setKind('page')} />
      </View>
      {(mushafPages.data ?? 0) > 0 && <Button label="Open the Mushaf page view" tone="yellow" onPress={() => router.push('/mushaf?page=1')} />}
      {starts.data && starts.data.length === 0 && <NotReady feature="Juz and page navigation" needs="juz/page numbers in the imported script (the QUL script's juz_number / page_number fields)" />}
      {kind === 'page' && starts.data && starts.data.length > 0 && (
        <>
          <TextInput accessibilityLabel="Page number" keyboardType="number-pad" placeholder={`Page ${starts.data[0].n}–${starts.data[starts.data.length - 1].n}`} value={pageInput} onChangeText={setPageInput}
            style={{ borderWidth: border.width, borderColor: colors.ink, borderRadius: radius, backgroundColor: colors.white, padding: space.md, fontSize: 16, minHeight: 48 }} />
          <Button label="Go to page" disabled={!starts.data.some((s) => s.n === pageN)} onPress={() => open(pageN)} />
        </>
      )}
      {kind === 'juz' && starts.data?.map((s) => (
        <Pressable key={s.n} accessibilityRole="button" accessibilityLabel={`Juz ${s.n}`} onPress={() => open(s.n)}
          style={{ minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: space.md, backgroundColor: colors.white, borderWidth: border.width, borderColor: colors.ink, borderRadius: radius }}>
          <Text style={type.body}>Juz {s.n}</Text>
          <Text style={type.small}>starts {s.surahId}:{s.ayahNumber}</Text>
        </Pressable>
      ))}
    </Screen>
  );
}

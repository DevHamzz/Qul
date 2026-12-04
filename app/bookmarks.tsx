import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import {
  createCollection, deleteCollection, listBookmarks, listCollections, renameCollection,
  setBookmarkCollection, setBookmarkNote, toggleBookmark,
} from '@/data/userDb';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Chip } from '@/ui/Chip';
import { Screen } from '@/ui/Screen';
import { border, colors, radius, space, type } from '@/ui/theme';

const PALETTE = [colors.turquoise, colors.yellow, colors.lavender, colors.emerald];
const input = { borderWidth: border.width, borderColor: colors.ink, borderRadius: radius, backgroundColor: colors.white, padding: space.md, fontSize: 16, minHeight: 48 } as const;

export default function Bookmarks() {
  const router = useRouter();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<string | null>(null); // null = all
  const [search, setSearch] = useState('');
  const [newName, setNewName] = useState('');

  const marks = useQuery({ queryKey: ['bookmarks'], queryFn: listBookmarks });
  const cols = useQuery({ queryKey: ['collections'], queryFn: listCollections });
  const refresh = () => { qc.invalidateQueries({ queryKey: ['bookmarks'] }); qc.invalidateQueries({ queryKey: ['collections'] }); };
  const act = useMutation({ mutationFn: (fn: () => Promise<unknown>) => fn(), onSuccess: refresh });

  const current = cols.data?.find((c) => c.id === filter);
  const term = search.trim().toLowerCase();
  const shown = (marks.data ?? []).filter((b) =>
    (filter === null || b.collectionId === filter) &&
    (!term || `${b.surahId}:${b.ayahNumber}`.includes(term) || (b.note ?? '').toLowerCase().includes(term)));

  return (
    <Screen title="Bookmarks" subtitle="Saved verses, grouped your way.">
      <TextInput accessibilityLabel="Search bookmarks" placeholder="Search by verse (2:255) or note" value={search} onChangeText={setSearch} style={input} />

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        <Chip label="All" on={filter === null} press={() => setFilter(null)} />
        {cols.data?.map((c) => <Chip key={c.id} label={c.name} tone={c.color} on={filter === c.id} press={() => setFilter(c.id)} />)}
      </View>

      <Card>
        <Text style={type.label}>New collection</Text>
        <View style={{ flexDirection: 'row', gap: space.sm, marginTop: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <TextInput accessibilityLabel="Collection name" placeholder="Name" value={newName} onChangeText={setNewName} style={[input, { flex: 1, minWidth: 140 }]} />
          <Button label="Add" tone="turquoise" disabled={!newName.trim()}
            onPress={() => { const n = newName; setNewName(''); act.mutate(() => createCollection(n, PALETTE[(cols.data?.length ?? 0) % PALETTE.length])); }} />
        </View>
      </Card>

      {current && (
        <Card tone="ivory">
          <Text style={type.label}>Rename or delete “{current.name}”</Text>
          <TextInput key={current.id} accessibilityLabel="Rename collection" defaultValue={current.name} style={[input, { marginVertical: 8 }]}
            onEndEditing={(e) => act.mutate(() => renameCollection(current.id, e.nativeEvent.text))} />
          <Button label="Delete collection" tone="white" onPress={() => { setFilter(null); act.mutate(() => deleteCollection(current.id)); }} />
          <Text style={[type.small, { marginTop: 6 }]}>Its bookmarks are kept, just ungrouped.</Text>
        </Card>
      )}

      {marks.isLoading ? <Text style={type.body}>Loading…</Text> : null}
      {shown.length === 0 && !marks.isLoading && (
        <Card tone="lavender"><Text style={type.body}>{marks.data?.length ? 'No bookmarks match.' : 'No bookmarks yet. Tap Save on any verse in the reader.'}</Text></Card>
      )}
      {shown.map((b) => (
        <Card key={`${b.surahId}:${b.ayahNumber}`} tone={b.collectionId ? 'white' : 'ivory'}>
          <Text style={type.title}>{b.surahId}:{b.ayahNumber}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginVertical: 8 }}>
            <Chip label="None" on={!b.collectionId} press={() => act.mutate(() => setBookmarkCollection(b.surahId, b.ayahNumber, null))} />
            {cols.data?.map((c) => <Chip key={c.id} label={c.name} tone={c.color} on={b.collectionId === c.id} press={() => act.mutate(() => setBookmarkCollection(b.surahId, b.ayahNumber, c.id))} />)}
          </View>
          <TextInput accessibilityLabel="Note" placeholder="Add a note" defaultValue={b.note ?? ''} multiline style={[input, { marginBottom: 8 }]}
            onEndEditing={(e) => act.mutate(() => setBookmarkNote(b.surahId, b.ayahNumber, e.nativeEvent.text))} />
          <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
            <Button label="Open" tone="turquoise" onPress={() => router.push(`/surah/${b.surahId}?ayah=${b.ayahNumber}`)} />
            <Button label="Remove" tone="white" onPress={() => act.mutate(() => toggleBookmark(b.surahId, b.ayahNumber))} />
          </View>
        </Card>
      ))}
      <Button label="Back" tone="white" onPress={() => router.back()} />
    </Screen>
  );
}

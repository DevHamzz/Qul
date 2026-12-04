import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Text, TextInput } from 'react-native';
import { AYAH_COUNTS } from '../tools/ingest/validate';
import { addNote, deleteNote, searchNotes } from '@/data/userDb';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Screen } from '@/ui/Screen';
import { border, colors, radius, space, type } from '@/ui/theme';

const input = { borderWidth: border.width, borderColor: colors.ink, borderRadius: radius, backgroundColor: colors.white, padding: space.md, fontSize: 16, minHeight: 48 } as const;

export default function Tadabbur() {
  const qc = useQueryClient();
  const [surah, setSurah] = useState('');
  const [ayah, setAyah] = useState('');
  const [body, setBody] = useState('');
  const [query, setQuery] = useState('');
  const [err, setErr] = useState<string | null>(null);

  const notes = useQuery({ queryKey: ['notes', query], queryFn: () => searchNotes(query) });
  const save = useMutation({
    mutationFn: async () => {
      const s = Number(surah), a = Number(ayah);
      const max = AYAH_COUNTS[s - 1];
      if (!Number.isInteger(s) || !max) throw new Error('Surah must be 1–114');
      if (!Number.isInteger(a) || a < 1 || a > max) throw new Error(`Surah ${s} has ayahs 1–${max}`);
      if (!body.trim()) throw new Error('Write something first');
      await addNote(s, a, body);
    },
    onSuccess: () => { setBody(''); setErr(null); qc.invalidateQueries({ queryKey: ['notes'] }); },
    onError: (e: Error) => setErr(e.message),
  });
  const remove = useMutation({ mutationFn: deleteNote, onSuccess: () => qc.invalidateQueries({ queryKey: ['notes'] }) });

  return (
    <Screen title="Tadabbur" subtitle="Your own reflections, kept apart from the Qur'an and tafsir.">
      <Card>
        <Text style={type.label}>New reflection</Text>
        <TextInput accessibilityLabel="Surah number" keyboardType="number-pad" placeholder="Surah (1–114)" value={surah} onChangeText={setSurah} style={[input, { marginTop: 8 }]} />
        <TextInput accessibilityLabel="Ayah number" keyboardType="number-pad" placeholder="Ayah" value={ayah} onChangeText={setAyah} style={[input, { marginTop: 8 }]} />
        <TextInput accessibilityLabel="Reflection" multiline placeholder="Your reflection…" value={body} onChangeText={setBody} style={[input, { marginVertical: 8, minHeight: 96, textAlignVertical: 'top' }]} />
        {err && <Text style={[type.small, { marginBottom: 8 }]}>{err}</Text>}
        <Button label="Save" onPress={() => save.mutate()} disabled={save.isPending} />
      </Card>

      <TextInput accessibilityLabel="Search reflections" placeholder="Search your reflections" value={query} onChangeText={setQuery} style={input} />

      {notes.data?.length === 0 && (
        <Card tone="lavender"><Text style={type.body}>{query ? 'No reflections match.' : 'No reflections yet.'}</Text></Card>
      )}
      {notes.data?.map((n) => (
        <Card key={n.id} tone="ivory">
          <Text style={type.label}>Your note · {n.surahId}:{n.ayahNumber}</Text>
          <Text style={[type.body, { marginVertical: 8 }]}>{n.body}</Text>
          <Button label="Delete" tone="white" onPress={() => remove.mutate(n.id)} />
        </Card>
      ))}
    </Screen>
  );
}

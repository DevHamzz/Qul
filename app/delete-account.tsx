import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Linking, Text, TextInput } from 'react-native';
import { wipeLocalPersonalData } from '@/data/userDb';
import { DELETION_URL, deleteAccount } from '@/features/api';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Chip } from '@/ui/Chip';
import { Screen } from '@/ui/Screen';
import { border, colors, radius, space, type } from '@/ui/theme';

export default function DeleteAccount() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [wipe, setWipe] = useState(false);
  const del = useMutation({
    mutationFn: async () => { await deleteAccount(password); if (wipe) await wipeLocalPersonalData(); },
    onSuccess: () => Alert.alert('Account deleted', 'Your account and synced data were deleted.', [{ text: 'OK', onPress: () => router.replace('/(tabs)/profile') }]),
  });
  const confirm = () => Alert.alert('Delete account?', 'This permanently deletes your account and synced data. It cannot be undone.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: () => del.mutate() },
  ]);

  return (
    <Screen title="Delete account" subtitle="Permanent. Enter your password to confirm.">
      <Card tone="ivory">
        <Text style={type.body}>Deletes your account and everything synced to it from our server (bookmarks, collections, notes, vocabulary and memorisation progress, reading and listening history, friend connections). Data stored only on this phone stays unless you tick the option below.</Text>
      </Card>
      <TextInput accessibilityLabel="Password" secureTextEntry autoComplete="current-password" placeholder="Password" value={password} onChangeText={setPassword}
        style={{ borderWidth: border.width, borderColor: colors.ink, borderRadius: radius, backgroundColor: colors.white, padding: space.md, fontSize: 16, minHeight: 48 }} />
      <Chip label={wipe ? 'Also erase data on this phone: yes' : 'Also erase data on this phone: no'} on={wipe} press={() => setWipe(!wipe)} />
      {del.error ? <Text accessibilityLiveRegion="polite" style={type.body}>{(del.error as Error).message}</Text> : null}
      <Button label={del.isPending ? 'Deleting…' : 'Delete my account'} tone="yellow" disabled={!password || del.isPending} onPress={confirm} />
      {DELETION_URL ? <Button label="Delete from the web instead" tone="white" onPress={() => Linking.openURL(DELETION_URL)} /> : null}
      <Button label="Cancel" tone="white" onPress={() => router.back()} />
    </Screen>
  );
}

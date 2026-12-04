import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { apiConfigured, login, register } from '@/features/api';
import { syncNow } from '@/features/sync';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Chip } from '@/ui/Chip';
import { NotReady } from '@/ui/NotReady';
import { Screen } from '@/ui/Screen';
import { border, colors, radius, space, type } from '@/ui/theme';

const input = { borderWidth: border.width, borderColor: colors.ink, borderRadius: radius, backgroundColor: colors.white, padding: space.md, fontSize: 16, minHeight: 48 } as const;

export default function Auth() {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const valid = /^\S+@\S+\.\S+$/.test(email) && (mode === 'login' ? password.length > 0 : password.length >= 10);

  const go = useMutation({
    mutationFn: async () => {
      await (mode === 'login' ? login(email, password) : register(email, password));
      await syncNow().catch(() => {}); // a failed first sync must not undo a successful sign-in
    },
    onSuccess: () => router.back(),
  });

  if (!apiConfigured) {
    return <Screen title="Account"><NotReady feature="Accounts" needs="EXPO_PUBLIC_API_URL pointing at the deployed backend. The app works fully as a guest without it." /><Button label="Back" tone="white" onPress={() => router.back()} /></Screen>;
  }

  return (
    <Screen title="Account" subtitle="Optional. Sync your progress between devices.">
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip label="Sign in" on={mode === 'login'} press={() => setMode('login')} />
        <Chip label="Create account" on={mode === 'register'} press={() => setMode('register')} />
      </View>
      <TextInput accessibilityLabel="Email" autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" placeholder="Email" value={email} onChangeText={setEmail} style={input} />
      <TextInput accessibilityLabel="Password" secureTextEntry autoComplete={mode === 'login' ? 'current-password' : 'new-password'} textContentType={mode === 'login' ? 'password' : 'newPassword'} placeholder={mode === 'register' ? 'Password (10+ characters)' : 'Password'} value={password} onChangeText={setPassword} style={input} />
      {go.error ? <Text accessibilityLiveRegion="polite" style={type.body}>{(go.error as Error).message}</Text> : null}
      <Button label={go.isPending ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'} tone="emerald" disabled={!valid || go.isPending} onPress={() => go.mutate()} />
      <Card tone="ivory">
        <Text style={type.small}>Your bookmarks, collections, notes, vocabulary, memorisation progress and reading and listening history sync to your account. Nothing is shared with other people unless you turn on friends. You can delete your account at any time from Profile.</Text>
      </Card>
      {mode === 'login' && <Button label="Forgot password?" tone="white" onPress={() => router.push('/forgot-password')} />}
      <Button label="Not now" tone="white" onPress={() => router.back()} />
    </Screen>
  );
}

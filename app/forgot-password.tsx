import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Text, TextInput } from 'react-native';
import { apiConfigured, requestPasswordReset, resetPassword } from '@/features/api';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { NotReady } from '@/ui/NotReady';
import { Screen } from '@/ui/Screen';
import { border, colors, radius, space, type } from '@/ui/theme';

const input = { borderWidth: border.width, borderColor: colors.ink, borderRadius: radius, backgroundColor: colors.white, padding: space.md, fontSize: 16, minHeight: 48 } as const;

export default function ForgotPassword() {
  const router = useRouter();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [pw, setPw] = useState('');
  const send = useMutation({ mutationFn: () => requestPasswordReset(email), onSuccess: () => setStep('code') });
  const reset = useMutation({ mutationFn: () => resetPassword(email, code, pw) });

  if (!apiConfigured) return <Screen title="Reset password"><NotReady feature="Password reset" needs="EXPO_PUBLIC_API_URL" /><Button label="Back" tone="white" onPress={() => router.back()} /></Screen>;

  if (reset.isSuccess) {
    return <Screen title="Password changed"><Card tone="turquoise"><Text style={type.body}>Your password was changed and other devices were signed out. Sign in with the new one.</Text></Card><Button label="Sign in" onPress={() => router.replace('/auth')} /></Screen>;
  }
  return (
    <Screen title="Reset password" subtitle={step === 'email' ? 'We will email you a code.' : 'Enter the code from the email.'}>
      <TextInput accessibilityLabel="Email" autoCapitalize="none" keyboardType="email-address" autoComplete="email" placeholder="Email" value={email} onChangeText={setEmail} editable={step === 'email'} style={input} />
      {step === 'email' ? (
        <>
          {send.error ? <Text style={type.body}>{(send.error as Error).message}</Text> : null}
          <Button label={send.isPending ? 'Sending…' : 'Send code'} disabled={!/^\S+@\S+\.\S+$/.test(email) || send.isPending} onPress={() => send.mutate()} />
        </>
      ) : (
        <>
          <Card tone="ivory"><Text style={type.small}>If an account exists for that email, a code is on its way. It expires in 30 minutes.</Text></Card>
          <TextInput accessibilityLabel="Code" autoCapitalize="characters" autoCorrect={false} placeholder="Code" value={code} onChangeText={setCode} style={input} />
          <TextInput accessibilityLabel="New password" secureTextEntry autoComplete="new-password" placeholder="New password (10+ characters)" value={pw} onChangeText={setPw} style={input} />
          {reset.error ? <Text accessibilityLiveRegion="polite" style={type.body}>{(reset.error as Error).message}</Text> : null}
          <Button label={reset.isPending ? 'Saving…' : 'Change password'} tone="emerald" disabled={code.length < 8 || pw.length < 10 || reset.isPending} onPress={() => reset.mutate()} />
        </>
      )}
      <Button label="Back" tone="white" onPress={() => router.back()} />
    </Screen>
  );
}

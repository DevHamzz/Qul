import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Share, Text, TextInput, View } from 'react-native';
import { apiConfigured, friendsApi } from '@/features/api';
import { usePrefs } from '@/state/prefs';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Chip } from '@/ui/Chip';
import { NotReady } from '@/ui/NotReady';
import { Screen } from '@/ui/Screen';
import { border, colors, radius, space, type } from '@/ui/theme';

const input = { borderWidth: border.width, borderColor: colors.ink, borderRadius: radius, backgroundColor: colors.white, padding: space.md, fontSize: 16, minHeight: 48 } as const;

/**
 * Optional and private by default: nothing is shared until you save a display name and choose to share, friends must
 * accept each other, and only weekly totals (minutes, verses) are visible. No notifications, no streaks, no "falling behind".
 */
export default function Friends() {
  const router = useRouter();
  const qc = useQueryClient();
  const signedIn = usePrefs((s) => s.accountEmail !== null);
  const hideRanks = usePrefs((s) => s.hideRanks);
  const update = usePrefs((s) => s.update);
  const on = apiConfigured && signedIn;
  const refresh = () => qc.invalidateQueries({ queryKey: ['friends'] });

  const profile = useQuery({ queryKey: ['friends', 'profile'], queryFn: friendsApi.profile, enabled: on });
  const list = useQuery({ queryKey: ['friends', 'list'], queryFn: friendsApi.list, enabled: on && !!profile.data?.displayName });
  const board = useQuery({ queryKey: ['friends', 'board'], queryFn: friendsApi.board, enabled: on && !!profile.data?.displayName });

  const [name, setName] = useState('');
  const [share, setShare] = useState(false);
  const [code, setCode] = useState('');
  useEffect(() => { if (profile.data) { setName(profile.data.displayName ?? ''); setShare(profile.data.shareProgress); } }, [profile.data]);

  const save = useMutation({ mutationFn: () => friendsApi.setProfile(name, share), onSuccess: refresh });
  const rotate = useMutation({ mutationFn: friendsApi.rotate, onSuccess: refresh });
  const add = useMutation({ mutationFn: () => friendsApi.request(code), onSuccess: () => { setCode(''); refresh(); } });
  const accept = useMutation({ mutationFn: friendsApi.accept, onSuccess: refresh });
  const cancel = useMutation({ mutationFn: friendsApi.cancel, onSuccess: refresh });
  const remove = useMutation({ mutationFn: friendsApi.remove, onSuccess: refresh });
  const err = [save, rotate, add, accept, cancel, remove].map((m) => m.error as Error | null).find(Boolean);

  if (!on) {
    return <Screen title="Friends"><NotReady feature="Friends" needs="an account (Profile → Sign in) and a configured server" /><Button label="Back" tone="white" onPress={() => router.back()} /></Screen>;
  }

  return (
    <Screen title="Friends" subtitle="Optional. Only weekly totals are shared, only with friends you accept.">
      <Card tone="ivory">
        <Text style={type.label}>Your friends profile</Text>
        <TextInput accessibilityLabel="Display name" placeholder="Display name (not your email)" value={name} onChangeText={setName} maxLength={30} style={[input, { marginTop: 8 }]} />
        <View style={{ marginTop: 8 }}><Chip label={share ? 'Friends can see my weekly totals' : 'My totals are hidden'} on={share} press={() => setShare(!share)} /></View>
        <View style={{ marginTop: 8 }}><Button label={save.isPending ? 'Saving…' : 'Save'} tone="turquoise" disabled={name.trim().length < 2 || save.isPending} onPress={() => save.mutate()} /></View>
      </Card>

      {err ? <Text accessibilityLiveRegion="polite" style={type.body}>{err.message}</Text> : null}

      {profile.data?.displayName && (
        <>
          <Card tone="white">
            <Text style={type.label}>Your code</Text>
            <Text selectable style={[type.title, { marginVertical: 6 }]}>{profile.data.code}</Text>
            <Text style={type.small}>Share it only with people you want as friends. They still need your approval. Changing it stops the old code working.</Text>
            <View style={{ gap: 8, marginTop: 8 }}>
              <Button label="Share my code" tone="white" onPress={() => Share.share({ message: `Add me on QUL with this code: ${profile.data!.code}` })} />
              <Button label="Get a new code" tone="white" onPress={() => rotate.mutate()} />
            </View>
          </Card>

          <Card tone="white">
            <Text style={type.label}>Add a friend</Text>
            <TextInput accessibilityLabel="Friend's code" autoCapitalize="characters" autoCorrect={false} placeholder="Their code" value={code} onChangeText={setCode} style={[input, { marginVertical: 8 }]} />
            <Button label={add.isPending ? 'Sending…' : 'Send request'} disabled={code.trim().length < 8 || add.isPending} onPress={() => add.mutate()} />
            {add.isSuccess && <Text style={[type.small, { marginTop: 8 }]}>Request sent. You will be connected once they accept.</Text>}
          </Card>

          {list.data?.incoming.map((r) => (
            <Card key={r.id} tone="yellow">
              <Text style={type.body}>{r.displayName ?? 'Someone'} wants to connect.</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                <Button label="Accept" tone="white" onPress={() => accept.mutate(r.id)} />
                <Button label="Decline" tone="white" onPress={() => cancel.mutate(r.id)} />
              </View>
            </Card>
          ))}
          {list.data?.outgoing.map((r) => (
            <Card key={r.id} tone="ivory">
              <Text style={type.body}>Waiting for {r.displayName ?? 'them'} to accept.</Text>
              <Button label="Cancel request" tone="white" onPress={() => cancel.mutate(r.id)} />
            </Card>
          ))}

          <Card tone="turquoise">
            <Text style={type.label}>This week</Text>
            <Text style={[type.small, { marginBottom: 8 }]}>Minutes and verses read in the last 7 days, from synced history.</Text>
            {board.data?.rows.map((r) => (
              <View key={r.userId} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}>
                <Text style={type.body}>{hideRanks ? '' : `${r.rank}. `}{r.displayName}{r.isMe ? ' (you)' : ''}</Text>
                <Text style={type.body}>{r.minutes} min · {r.verses} verses</Text>
              </View>
            ))}
            {board.data && board.data.notSharing > 0 && <Text style={[type.small, { marginTop: 4 }]}>{board.data.notSharing} friend{board.data.notSharing === 1 ? ' keeps' : 's keep'} their progress private.</Text>}
            <View style={{ marginTop: 8 }}><Chip label={hideRanks ? 'Ranks hidden' : 'Ranks shown'} on={!hideRanks} press={() => update({ hideRanks: !hideRanks })} /></View>
          </Card>

          {list.data?.friends.map((f) => (
            <Card key={f.userId} tone="white">
              <Text style={type.body}>{f.displayName ?? 'Friend'}</Text>
              <Button label="Remove friend" tone="white" onPress={() => Alert.alert('Remove friend?', 'You will stop seeing each other on the board.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => remove.mutate(f.userId) }])} />
            </Card>
          ))}
        </>
      )}
      <Button label="Back" tone="white" onPress={() => router.back()} />
    </Screen>
  );
}

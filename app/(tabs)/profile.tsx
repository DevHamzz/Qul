import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Linking, Text, View } from 'react-native';
import { API_URL, apiConfigured, DELETION_URL, logout } from '@/features/api';
import { crashReportingAvailable } from '@/features/crash';
import { syncNow } from '@/features/sync';
import { LEVELS } from '@/logic/levels';
import { usePrefs } from '@/state/prefs';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Chip } from '@/ui/Chip';
import { Screen } from '@/ui/Screen';
import { type } from '@/ui/theme';

export default function Profile() {
  const router = useRouter();
  const goal = usePrefs((s) => s.dailyGoalMinutes);
  const setGoal = usePrefs((s) => s.setGoal);
  const reminders = usePrefs((s) => s.remindersEnabled);
  const hour = usePrefs((s) => s.reminderHour);
  const email = usePrefs((s) => s.accountEmail);
  const crash = usePrefs((s) => s.crashReports);
  const update = usePrefs((s) => s.update);
  const sync = useMutation({ mutationFn: syncNow });
  const out = useMutation({ mutationFn: logout });

  return (
    <Screen title="Profile" subtitle={email ? `Signed in as ${email}` : "You're using QUL as a guest."}>
      <Card>
        <Text style={type.label}>Daily goal</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
          {LEVELS.map((l) => <Chip key={l.minutes} label={`${l.name} · ${l.minutes} min`} on={goal === l.minutes} press={() => setGoal(l.minutes)} />)}
        </View>
        <Text style={[type.body, { marginTop: 12 }]}>Reminders: {reminders ? `on, ${hour}:00` : 'off'}</Text>
      </Card>
      {crashReportingAvailable && (
        <Card tone="white">
          <Text style={type.label}>Crash reports</Text>
          <Text style={[type.body, { marginVertical: 8 }]}>Send anonymous crash details to help fix bugs. No account, verses, notes or reading history are included. Off unless you turn it on.</Text>
          <Chip label={crash ? 'On' : 'Off'} on={crash} press={() => update({ crashReports: !crash })} />
        </Card>
      )}
      {apiConfigured && <Button label="Privacy policy" tone="white" onPress={() => Linking.openURL(`${API_URL.replace(/\/$/, '')}/privacy`)} />}
      {DELETION_URL ? <Button label="Delete data from the web" tone="white" onPress={() => Linking.openURL(DELETION_URL)} /> : null}
      <Button label="Challenges" tone="yellow" onPress={() => router.push('/challenges')} />
      <Button label="My progress" tone="turquoise" onPress={() => router.push('/progress')} />
      <Button label="Bookmarks" tone="yellow" onPress={() => router.push('/bookmarks')} />
      <Button label="Tadabbur (my reflections)" tone="lavender" onPress={() => router.push('/tadabbur')} />
      {email ? (
        <Card tone="white">
          <Text style={type.label}>Account</Text>
          <Text style={[type.body, { marginVertical: 8 }]}>Your progress syncs between your devices.</Text>
          {sync.isSuccess ? <Text style={type.small}>Synced.{sync.data.rejected ? ` ${sync.data.rejected} item(s) could not be synced.` : ''}</Text> : null}
          {sync.error ? <Text style={type.small}>{(sync.error as Error).message}</Text> : null}
          <View style={{ gap: 8, marginTop: 8 }}>
            <Button label={sync.isPending ? 'Syncing…' : 'Sync now'} tone="turquoise" disabled={sync.isPending} onPress={() => sync.mutate()} />
            <Button label="Friends" tone="lavender" onPress={() => router.push('/friends')} />
            <Button label="Sign out" tone="white" disabled={out.isPending} onPress={() => out.mutate()} />
            <Button label="Delete account" tone="white" onPress={() => router.push('/delete-account')} />
          </View>
        </Card>
      ) : (
        <Button label="Sign in or create an account" tone="white" onPress={() => router.push('/auth')} />
      )}
    </Screen>
  );
}

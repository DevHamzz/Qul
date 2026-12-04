import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React from 'react';
import { Text } from 'react-native';
import { listListening, listSessions } from '@/data/userDb';
import { CHALLENGES, challengeStatus } from '@/logic/challenges';
import { usePrefs } from '@/state/prefs';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { ProgressBar } from '@/ui/ProgressBar';
import { Screen } from '@/ui/Screen';
import { type } from '@/ui/theme';

const unit = { readMinutes: 'min read', verses: 'verses read', listenMinutes: 'min listened' } as const;

export default function Challenges() {
  const router = useRouter();
  const active = usePrefs((s) => s.activeChallenge);
  const update = usePrefs((s) => s.update);
  const data = useQuery({ queryKey: ['challengeData'], queryFn: async () => ({ reading: await listSessions(), listening: await listListening() }) });
  const current = active ? CHALLENGES.find((c) => c.id === active.id) : undefined;
  const st = current && active && data.data ? challengeStatus(current, active.startedAt, Date.now(), data.data.reading, data.data.listening) : null;

  return (
    <Screen title="Challenges" subtitle="Private to you. No rankings, nothing to lose.">
      {current && st && (
        <Card tone="yellow">
          <Text style={type.label}>Current challenge</Text>
          <Text style={[type.title, { marginVertical: 6 }]}>{current.title}</Text>
          <ProgressBar value={st.fraction} tone="turquoise" />
          <Text style={[type.body, { marginTop: 8 }]}>{st.value} / {st.target} {unit[current.metric]}</Text>
          <Text style={[type.body, { marginTop: 4 }]}>
            {st.done ? 'Done. Well done.' : st.ended ? 'This one has ended. Start another whenever you like.' : `${st.daysLeft} day${st.daysLeft === 1 ? '' : 's'} left`}
          </Text>
          <Button label={st.done || st.ended ? 'Finish' : 'Stop this challenge'} tone="white" onPress={() => update({ activeChallenge: null })} />
        </Card>
      )}
      {!current && CHALLENGES.map((c) => (
        <Card key={c.id} tone="ivory">
          <Text style={type.title}>{c.title}</Text>
          <Text style={[type.body, { marginVertical: 8 }]}>{c.blurb}</Text>
          <Button label="Start" tone="turquoise" onPress={() => update({ activeChallenge: { id: c.id, startedAt: Date.now() } })} />
        </Card>
      ))}
      <Button label="Back" tone="white" onPress={() => router.back()} />
    </Screen>
  );
}

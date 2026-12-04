import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getContent, getDailyAyah } from '@/data/content';
import { listSessions } from '@/data/userDb';
import { levelName, suggestNextLevel } from '@/logic/levels';
import { currentStreak, dayKey, minutesByDay, weekStrip } from '@/logic/progress';
import { usePrefs } from '@/state/prefs';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { ProgressBar } from '@/ui/ProgressBar';
import { Screen } from '@/ui/Screen';
import { colors, type } from '@/ui/theme';

const INITIALS = 'SMTWTFS';
const weekdayOf = (key: string) => { const [y, m, d] = key.split('-').map(Number); return INITIALS[new Date(y, m - 1, d).getDay()]; };

export default function Home() {
  const router = useRouter();
  const prefs = usePrefs();
  const now = Date.now();
  const dayNumber = Math.floor((now - new Date().getTimezoneOffset() * 60000) / 86_400_000);

  const sessions = useQuery({ queryKey: ['sessions'], queryFn: listSessions });
  const installed = useQuery({ queryKey: ['content'], queryFn: async () => (await getContent()) !== null });
  const daily = useQuery({ queryKey: ['daily', dayNumber, prefs.translationId], queryFn: () => getDailyAyah(dayNumber, prefs.translationId), enabled: installed.data === true });

  const data = sessions.data ?? [];
  const goal = prefs.dailyGoalMinutes;
  const today = minutesByDay(data).get(dayKey(now)) ?? 0;
  const streak = currentStreak(data, goal, now);
  const week = weekStrip(data, goal, now);
  const suggestion = suggestNextLevel(data, goal, now);
  const showSuggestion = suggestion !== null && prefs.suggestDismissedDay !== dayKey(now);

  return (
    <Screen title="Salaam" subtitle="Small and steady is enough.">
      <Card tone="turquoise">
        <Text style={type.label}>Today's goal · {levelName(goal)}</Text>
        <Text style={[type.title, { marginVertical: 8 }]}>{Math.floor(today)} of {goal} min</Text>
        <ProgressBar value={today / goal} tone="yellow" />
        <Text style={[type.small, { marginTop: 8 }]}>{streak > 0 ? `${streak}-day streak` : 'Start whenever you like.'}</Text>
      </Card>

      <Card>
        <Text style={type.label}>This week</Text>
        <View style={styles.week}>
          {week.map((d) => (
            <View key={d.day} accessibilityLabel={`${d.day}: ${Math.round(d.minutes)} minutes${d.goalMet ? ', goal met' : ''}`}
              style={[styles.day, { backgroundColor: d.goalMet ? colors.turquoise : d.read ? colors.yellow : colors.ivory }]}>
              <Text style={type.small}>{weekdayOf(d.day)}</Text>
            </View>
          ))}
        </View>
        <Text style={[type.small, { marginTop: 8 }]}>Days without reading are just empty boxes.</Text>
      </Card>

      {showSuggestion && (
        <Card tone="lavender">
          <Text style={type.label}>You've met your goal 7 days running</Text>
          <Text style={[type.body, { marginVertical: 6 }]}>Want to try {suggestion} minutes a day? Your call; nothing changes unless you accept.</Text>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Button label={`Try ${suggestion} min`} tone="yellow" onPress={() => prefs.update({ dailyGoalMinutes: suggestion! })} />
            <Button label="Not now" tone="white" onPress={() => prefs.update({ suggestDismissedDay: dayKey(now) })} />
          </View>
        </Card>
      )}

      {prefs.lastRead && (
        <Card tone="yellow">
          <Text style={type.label}>Continue reading</Text>
          <Text style={[type.title, { marginVertical: 6 }]}>Surah {prefs.lastRead.surahId}, verse {prefs.lastRead.ayahNumber}</Text>
          <Button label="Continue" tone="white" onPress={() => router.push(`/surah/${prefs.lastRead!.surahId}?ayah=${prefs.lastRead!.ayahNumber}`)} />
        </Card>
      )}

      {daily.data && (
        <Card tone="ivory">
          <Text style={type.label}>Verse of the day · {daily.data.surahId}:{daily.data.ayahNumber}</Text>
          <Text style={{ fontSize: prefs.fontSize, lineHeight: prefs.fontSize * 1.9, textAlign: 'right', writingDirection: 'rtl', color: colors.ink, marginVertical: 8 }}>{daily.data.text}</Text>
          {daily.data.translation ? <Text style={type.body}>{daily.data.translation}</Text> : null}
          {daily.data.attribution ? <Text style={[type.small, { marginTop: 6 }]}>{daily.data.attribution}</Text> : null}
          <View style={{ marginTop: 8 }}><Button label="Read in context" tone="white" onPress={() => router.push(`/surah/${daily.data!.surahId}?ayah=${daily.data!.ayahNumber}`)} /></View>
        </Card>
      )}
      {installed.data === false && (
        <Card tone="lavender">
          <Text style={type.body}>Install the Qur'an in the Read tab to see your verse of the day and continue reading.</Text>
        </Card>
      )}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Button label="Read" tone="turquoise" onPress={() => router.push('/(tabs)/read')} />
        <Button label="Listen" tone="lavender" onPress={() => router.push('/(tabs)/listen')} />
        <Button label="Learn" tone="yellow" onPress={() => router.push('/(tabs)/learn')} />
        <Button label="Memorise" tone="white" onPress={() => router.push('/memorise')} />
      </View>

      <Card>
        <Text style={type.label}>Reminders</Text>
        <Text style={[type.body, { marginTop: 4 }]}>
          {prefs.remindersEnabled ? `Daily at ${prefs.reminderHour}:00${prefs.fridayReminder ? ', plus Friday 9:00' : ''}` : 'Off. You can turn them on in Profile.'}
        </Text>
      </Card>
      <Button label="My progress" tone="white" onPress={() => router.push('/progress')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  day: { width: 38, height: 38, borderWidth: 3, borderColor: colors.ink, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});

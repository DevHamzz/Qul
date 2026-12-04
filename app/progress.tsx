import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { listeningMinutes, listSessions } from '@/data/userDb';
import { currentStreak, lastDays, monthGrid, totalMinutes, totalVerses, weekStrip } from '@/logic/progress';
import { usePrefs } from '@/state/prefs';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Screen } from '@/ui/Screen';
import { colors, type } from '@/ui/theme';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export default function Progress() {
  const router = useRouter();
  const goal = usePrefs((s) => s.dailyGoalMinutes);
  const [offset, setOffset] = useState(0);
  const { data, isLoading, error } = useQuery({ queryKey: ['sessions'], queryFn: listSessions });
  const listening = useQuery({ queryKey: ['listening'], queryFn: listeningMinutes });
  const now = Date.now();

  if (isLoading) return <Screen title="Progress"><Text style={type.body}>Loading…</Text></Screen>;
  if (error || !data) return <Screen title="Progress"><Card tone="lavender"><Text style={type.body}>Couldn't load your progress. Go back and try again.</Text></Card></Screen>;

  const month = new Date(new Date(now).getFullYear(), new Date(now).getMonth() + offset, 1);
  const grid = monthGrid(data, goal, month.getFullYear(), month.getMonth(), now);
  const bars = lastDays(data, 14, now);
  const peak = Math.max(goal, ...bars.map((b) => b.minutes));
  const week = weekStrip(data, goal, now);

  return (
    <Screen title="Progress" subtitle="Counts what you've done, never what you missed.">
      {data.length === 0 && (
        <Card tone="lavender">
          <Text style={type.title}>No sessions yet</Text>
          <Text style={[type.body, { marginTop: 6 }]}>Reading sessions appear here after you read in the reader.</Text>
        </Card>
      )}
      <View style={styles.row}>
        <Card tone="turquoise" style={styles.stat}><Text style={type.label}>Streak</Text><Text style={type.display}>{currentStreak(data, goal, now)}</Text></Card>
        <Card tone="yellow" style={styles.stat}><Text style={type.label}>Minutes</Text><Text style={type.display}>{totalMinutes(data)}</Text></Card>
        <Card style={styles.stat}><Text style={type.label}>Verses</Text><Text style={type.display}>{totalVerses(data)}</Text></Card>
      </View>
      <Card tone="lavender"><Text style={type.label}>Listening</Text><Text style={type.display}>{listening.data ?? 0} min</Text></Card>

      <Card>
        <Text style={type.label}>Last 7 days</Text>
        <View style={styles.week}>
          {week.map((d) => (
            <View key={d.day} accessibilityLabel={`${d.day}: ${Math.round(d.minutes)} minutes${d.goalMet ? ', goal met' : ''}`}
              style={[styles.day, { backgroundColor: d.goalMet ? colors.turquoise : d.read ? colors.yellow : colors.ivory }]}>
              <Text style={type.small}>{Math.round(d.minutes)}</Text>
            </View>
          ))}
        </View>
      </Card>

      <Card>
        <Text style={type.label}>Minutes per day, last 14 days (goal {goal})</Text>
        <View style={styles.bars} accessible accessibilityLabel={`Bar chart of minutes per day. Total ${Math.round(bars.reduce((a, b) => a + b.minutes, 0))} minutes in 14 days.`}>
          {bars.map((b) => (
            <View key={b.day} style={{ flex: 1, justifyContent: 'flex-end' }}>
              <View style={{ height: Math.max(2, (b.minutes / peak) * 90), backgroundColor: b.minutes >= goal ? colors.turquoise : colors.yellow, borderWidth: 2, borderColor: colors.ink }} />
            </View>
          ))}
        </View>
      </Card>

      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Button label="Prev" tone="white" onPress={() => setOffset(offset - 1)} />
          <Text style={type.title}>{MONTHS[month.getMonth()]} {month.getFullYear()}</Text>
          <Button label="Next" tone="white" disabled={offset >= 0} onPress={() => setOffset(offset + 1)} />
        </View>
        <View style={styles.cal}>
          {'MTWTFSS'.split('').map((c, i) => <View key={`h${i}`} style={styles.cell}><Text style={type.label}>{c}</Text></View>)}
          {grid.map((c, i) => (
            <View key={i} style={styles.cell}>
              {c && (
                <View accessibilityLabel={`${MONTHS[month.getMonth()]} ${c.day}${c.goalMet ? ', goal met' : c.read ? ', read' : ''}`}
                  style={[styles.calDay, { backgroundColor: c.goalMet ? colors.turquoise : c.read ? colors.yellow : colors.ivory, opacity: c.future ? 0.4 : 1 }]}>
                  <Text style={type.small}>{c.day}</Text>
                </View>
              )}
            </View>
          ))}
        </View>
        <Text style={[type.small, { marginTop: 8 }]}>Turquoise: goal met. Yellow: read, below goal.</Text>
      </Card>
      <Button label="Back" tone="white" onPress={() => router.back()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12 },
  stat: { minWidth: 90 },
  week: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  day: { width: 38, height: 38, borderWidth: 3, borderColor: colors.ink, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 100, marginTop: 10 },
  cal: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 12 },
  cell: { width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 3 },
  calDay: { width: 34, height: 34, borderWidth: 2, borderColor: colors.ink, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
});

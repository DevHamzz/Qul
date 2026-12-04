import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { NotReady } from '@/ui/NotReady';
import { border, colors, MIN_TOUCH, radius, space, type } from '@/ui/theme';
import { cancelReminders, scheduleDailyReminder } from '@/features/reminders';
import { LEVELS } from '@/logic/levels';
import { usePrefs } from '@/state/prefs';

const HOURS = [6, 13, 18, 20, 22];
type Step = 'welcome' | 'goal' | 'content' | 'reminders';

export default function Onboarding() {
  const router = useRouter();
  const { dailyGoalMinutes, setGoal, setReminders, completeOnboarding } = usePrefs();
  const [step, setStep] = useState<Step>('welcome');
  const [remind, setRemind] = useState(false);
  const [hour, setHour] = useState(20);
  const [friday, setFriday] = useState(false);
  const [denied, setDenied] = useState(false);

  const finish = async () => {
    let enabled = remind;
    if (remind) {
      const ok = await scheduleDailyReminder(hour, friday);
      if (!ok) {
        setDenied(true);
        enabled = false;
      }
    } else {
      await cancelReminders();
    }
    setReminders({ enabled, hour, friday });
    completeOnboarding();
    router.replace('/(tabs)');
  };

  const Chip = ({ label, on, press }: { label: string; on: boolean; press: () => void }) => (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={press}
      style={{
        minHeight: MIN_TOUCH,
        minWidth: MIN_TOUCH,
        paddingHorizontal: space.lg,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: border.width,
        borderColor: colors.ink,
        borderRadius: radius,
        backgroundColor: on ? colors.yellow : colors.white,
      }}
    >
      <Text style={type.label}>{label}</Text>
    </Pressable>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.ivory, padding: space.lg, justifyContent: 'center', gap: space.lg }}>
      {step === 'welcome' && (
        <>
          <Text accessibilityRole="header" style={type.display}>QUL</Text>
          <Card tone="turquoise">
            <Text style={type.title}>Read, listen, learn and memorise.</Text>
            <Text style={[type.body, { marginTop: 8 }]}>
              Build a steady habit with the Qur'an. No account needed to begin, and no pressure when you miss a day.
            </Text>
          </Card>
          <Button label="Get started" onPress={() => setStep('goal')} />
        </>
      )}

      {step === 'goal' && (
        <>
          <Text accessibilityRole="header" style={type.display}>Daily goal</Text>
          <Text style={type.body}>Minutes of Qur'an per day. You can change this any time.</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
            {LEVELS.map((l) => (
              <Chip key={l.minutes} label={`${l.name} · ${l.minutes} min`} on={dailyGoalMinutes === l.minutes} press={() => setGoal(l.minutes)} />
            ))}
          </View>
          <Button label="Next" onPress={() => setStep('content')} />
        </>
      )}

      {step === 'content' && (
        <>
          <Text accessibilityRole="header" style={type.display}>Translation & reciter</Text>
          <NotReady feature="Choose translation and reciter" needs="licence-audited QUL datasets (Phases 2–3). You'll pick these in Settings once available." />
          <Button label="Next" onPress={() => setStep('reminders')} />
        </>
      )}

      {step === 'reminders' && (
        <>
          <Text accessibilityRole="header" style={type.display}>Reminders</Text>
          <Text style={type.body}>One gentle reminder a day, only if you want it.</Text>
          <View style={{ flexDirection: 'row', gap: space.md }}>
            <Chip label="Remind me" on={remind} press={() => setRemind(true)} />
            <Chip label="No reminders" on={!remind} press={() => setRemind(false)} />
          </View>
          {remind && (
            <>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
                {HOURS.map((h) => (
                  <Chip key={h} label={`${h}:00`} on={hour === h} press={() => setHour(h)} />
                ))}
              </View>
              <Chip label="Also Friday morning" on={friday} press={() => setFriday(!friday)} />
            </>
          )}
          {denied && <Text style={type.small}>Notification permission was not granted, so reminders stay off.</Text>}
          <Button label="Start reading" tone="emerald" onPress={finish} />
        </>
      )}
    </SafeAreaView>
  );
}

import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** Non-sensitive local preferences. Tokens belong in expo-secure-store, never here. */
type PrefsData = {
  onboarded: boolean;
  dailyGoalMinutes: number;
  translationId: number | null; // content source id of the chosen translation
  reciterId: number | null;
  remindersEnabled: boolean;
  reminderHour: number;
  fridayReminder: boolean;
  lastRead: { surahId: number; ayahNumber: number } | null;
  fontSize: number;
  showTranslation: boolean;
  showTajweed: boolean;
  showWords: boolean;
  readerTheme: 'light' | 'sepia' | 'dark';
  suggestDismissedDay: string | null;
  lastSyncAt: number; // device clock at the start of the last successful sync (push cursor); 0 = never
  lastPullAt: number; // server clock returned by the last pull (pull cursor)
  accountEmail: string | null; // shown in Profile; the tokens themselves live in SecureStore
  tafsirId: number | null;
  crashReports: boolean; // opt-in; default off
  hideRanks: boolean; // friends board: show a plain list instead of ranks
  activeChallenge: { id: string; startedAt: number } | null;
};

type PrefsState = PrefsData & {
  update: (p: Partial<PrefsData>) => void;
  setGoal: (minutes: number) => void;
  setReminders: (p: { enabled: boolean; hour: number; friday: boolean }) => void;
  completeOnboarding: () => void;
};

export const usePrefs = create<PrefsState>()(
  persist(
    (set) => ({
      onboarded: false,
      dailyGoalMinutes: 5,
      translationId: null,
      reciterId: null,
      remindersEnabled: false,
      reminderHour: 20,
      fridayReminder: false,
      lastRead: null,
      fontSize: 28,
      showTranslation: true,
      showTajweed: false,
      showWords: false,
      readerTheme: 'light',
      suggestDismissedDay: null,
      lastSyncAt: 0,
      lastPullAt: 0,
      accountEmail: null,
      tafsirId: null,
      crashReports: false,
      hideRanks: false,
      activeChallenge: null,
      update: (p) => set(p),
      setGoal: (dailyGoalMinutes) => set({ dailyGoalMinutes }),
      setReminders: ({ enabled, hour, friday }) => set({ remindersEnabled: enabled, reminderHour: hour, fridayReminder: friday }),
      completeOnboarding: () => set({ onboarded: true }),
    }),
    { name: 'qul-prefs', storage: createJSONStorage(() => AsyncStorage) },
  ),
);

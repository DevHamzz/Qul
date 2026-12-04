import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { setCrashReporting } from '@/features/crash';
import { usePrefs } from '@/state/prefs';

const queryClient = new QueryClient();

export default function RootLayout() {
  const crash = usePrefs((s) => s.crashReports);
  useEffect(() => { setCrashReporting(crash); }, [crash]);
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false }} />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

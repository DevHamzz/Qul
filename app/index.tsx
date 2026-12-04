import { Redirect } from 'expo-router';
import { usePrefs } from '@/state/prefs';

export default function Index() {
  const onboarded = usePrefs((s) => s.onboarded);
  return <Redirect href={onboarded ? '/(tabs)' : '/onboarding'} />;
}

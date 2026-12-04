import { Tabs } from 'expo-router';
import { Text } from 'react-native';
import { border, colors, type } from '@/ui/theme';

const tab = (title: string, glyph: string) => ({
  title,
  tabBarIcon: ({ focused }: { focused: boolean }) => (
    <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.55 }}>{glyph}</Text>
  ),
});

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.ink,
        tabBarLabelStyle: { ...type.small, fontWeight: '800' },
        tabBarStyle: {
          backgroundColor: colors.yellow,
          borderTopWidth: border.width,
          borderTopColor: colors.ink,
          height: 64,
          paddingTop: 6,
        },
      }}
    >
      <Tabs.Screen name="index" options={tab('Home', '■')} />
      <Tabs.Screen name="read" options={tab('Read', '▤')} />
      <Tabs.Screen name="listen" options={tab('Listen', '▶')} />
      <Tabs.Screen name="learn" options={tab('Learn', '◆')} />
      <Tabs.Screen name="profile" options={tab('Profile', '●')} />
    </Tabs>
  );
}

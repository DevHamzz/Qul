import { useRouter } from 'expo-router';
import React from 'react';
import { Text } from 'react-native';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Screen } from '@/ui/Screen';
import { type } from '@/ui/theme';

export default function Learn() {
  const router = useRouter();
  return (
    <Screen title="Learn" subtitle="Vocabulary, memorisation and reflection.">
      <Card tone="turquoise">
        <Text style={type.title}>Vocabulary</Text>
        <Text style={[type.body, { marginVertical: 8 }]}>Match Arabic words to meanings, at three difficulty levels, with spaced review.</Text>
        <Button label="Practise words" tone="white" onPress={() => router.push('/vocab')} />
      </Card>
      <Card tone="ivory">
        <Text style={type.title}>Fill in the blanks</Text>
        <Text style={[type.body, { marginVertical: 8 }]}>Complete a verse from a word bank. Four levels, easy to extreme.</Text>
        <Button label="Start a test" tone="white" onPress={() => router.push('/cloze')} />
      </Card>
      <Card tone="yellow">
        <Text style={type.title}>Memorise</Text>
        <Text style={[type.body, { marginVertical: 8 }]}>Hide the text, recite, reveal, and mark how it went.</Text>
        <Button label="Open memorisation" tone="white" onPress={() => router.push('/memorise')} />
      </Card>
      <Card tone="lavender">
        <Text style={type.title}>Tadabbur</Text>
        <Text style={[type.body, { marginVertical: 8 }]}>Your own reflections on verses.</Text>
        <Button label="My reflections" tone="white" onPress={() => router.push('/tadabbur')} />
      </Card>
      <Card tone="white">
        <Text style={type.title}>Tafsir</Text>
        <Text style={[type.body, { marginVertical: 8 }]}>Open any verse in the reader and tap Tafsir. Entries come from the tafsir resources you have installed and always name their source.</Text>
        <Button label="Open the reader" tone="white" onPress={() => router.push('/(tabs)/read')} />
      </Card>
    </Screen>
  );
}

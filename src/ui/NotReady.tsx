import React from 'react';
import { Text } from 'react-native';
import { Card } from './Card';
import { type } from './theme';

/** Honest placeholder for features whose data is not yet imported (spec §14). */
export function NotReady({ feature, needs }: { feature: string; needs: string }) {
  return (
    <Card tone="lavender">
      <Text style={type.label}>Not yet available</Text>
      <Text style={[type.title, { marginTop: 6 }]}>{feature}</Text>
      <Text style={[type.body, { marginTop: 6 }]}>Waiting on: {needs}</Text>
    </Card>
  );
}

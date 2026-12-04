import React from 'react';
import { Pressable, Text } from 'react-native';
import { border, colors, MIN_TOUCH, radius, space, type } from './theme';

/** Selectable pill used for levels, reciters, filters. Selected state is announced to screen readers. */
export function Chip({ label, on, press, tone }: { label: string; on: boolean; press: () => void; tone?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={press}
      style={{ minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, paddingHorizontal: space.md, justifyContent: 'center', alignItems: 'center', borderWidth: border.width, borderColor: colors.ink, borderRadius: radius, backgroundColor: on ? (tone ?? colors.yellow) : colors.white }}>
      <Text style={type.label}>{label}</Text>
    </Pressable>
  );
}

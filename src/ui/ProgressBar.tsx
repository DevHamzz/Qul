import React from 'react';
import { StyleSheet, View } from 'react-native';
import { border, colors, radius } from './theme';

/** value is 0..1. Exposed to screen readers as a percentage. */
export function ProgressBar({ value, tone = 'turquoise' }: { value: number; tone?: keyof typeof colors }) {
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
      style={styles.track}
    >
      <View style={[styles.fill, { width: `${pct * 100}%`, backgroundColor: colors[tone] }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 22,
    borderWidth: border.width,
    borderColor: border.color,
    borderRadius: radius,
    backgroundColor: colors.white,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRightWidth: border.width, borderRightColor: border.color },
});

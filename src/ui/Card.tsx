import React from 'react';
import { StyleSheet, View, ViewProps } from 'react-native';
import { border, colors, radius, shadowOffset, space } from './theme';

type Props = ViewProps & { tone?: keyof typeof colors };

/** Neubrutalist card: ink border + hard offset shadow (a solid ink layer behind). */
export function Card({ tone = 'white', style, children, ...rest }: Props) {
  return (
    <View style={styles.wrap}>
      <View style={styles.shadow} />
      <View {...rest} style={[styles.card, { backgroundColor: colors[tone] }, style]}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginRight: shadowOffset, marginBottom: shadowOffset },
  shadow: {
    position: 'absolute',
    top: shadowOffset,
    left: shadowOffset,
    right: -shadowOffset,
    bottom: -shadowOffset,
    backgroundColor: colors.ink,
    borderRadius: radius,
  },
  card: {
    borderWidth: border.width,
    borderColor: border.color,
    borderRadius: radius,
    padding: space.lg,
  },
});

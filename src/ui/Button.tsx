import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { border, colors, MIN_TOUCH, radius, shadowOffset, space, type } from './theme';

type Props = {
  label: string;
  onPress: () => void;
  tone?: 'yellow' | 'turquoise' | 'lavender' | 'emerald' | 'white';
  disabled?: boolean;
  accessibilityHint?: string;
};

/** Pressed state moves the face onto its shadow, like a physical key. */
export function Button({ label, onPress, tone = 'yellow', disabled, accessibilityHint }: Props) {
  const textColor = tone === 'emerald' ? colors.white : colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={styles.wrap}
    >
      {({ pressed }) => (
        <View>
          <View style={styles.shadow} />
          <View
            style={[
              styles.face,
              { backgroundColor: disabled ? colors.ivory : colors[tone] },
              pressed && { transform: [{ translateX: shadowOffset }, { translateY: shadowOffset }] },
            ]}
          >
            <Text style={[type.label, { color: textColor, opacity: disabled ? 0.5 : 1 }]}>{label}</Text>
          </View>
        </View>
      )}
    </Pressable>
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
  face: {
    minHeight: MIN_TOUCH,
    paddingHorizontal: space.xl,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: border.width,
    borderColor: border.color,
    borderRadius: radius,
  },
});

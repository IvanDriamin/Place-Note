import React, { useRef } from "react";
import { Animated, Pressable, Text, StyleSheet, ViewStyle } from "react-native";
import { colors, radius } from "../constants/theme";

export function PrimaryButton({ title, onPress, disabled, style }: {
  title: string; onPress: () => void; disabled?: boolean; style?: ViewStyle;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const animate = (toValue: number) => Animated.spring(scale, {
    toValue, useNativeDriver: true, speed: 28, bounciness: 5
  }).start();

  return (
    <Animated.View style={[{ transform: [{ scale }] }, style]}>
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        onPress={onPress}
        onPressIn={() => animate(0.97)}
        onPressOut={() => animate(1)}
        style={[styles.button, disabled && styles.disabled]}
      >
        <Text style={styles.text}>{title}</Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 52, borderRadius: radius.medium, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center", paddingHorizontal: 20 },
  disabled: { opacity: 0.5 },
  text: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" }
});

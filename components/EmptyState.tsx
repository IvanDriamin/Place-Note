import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { colors } from "../constants/theme";

export function EmptyState({ title, description, icon = "⌖" }: {
  title: string; description: string; icon?: string;
}) {
  return (
    <View style={styles.wrap}>
      <View style={styles.icon}><Text style={styles.iconText}>{icon}</Text></View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.description}>{description}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32 },
  icon: { width: 76, height: 76, borderRadius: 26, backgroundColor: colors.accentSoft, alignItems: "center", justifyContent: "center", marginBottom: 18 },
  iconText: { fontSize: 34, color: colors.accent },
  title: { fontSize: 18, fontWeight: "700", color: colors.text, marginBottom: 8, textAlign: "center" },
  description: { fontSize: 14, lineHeight: 21, color: colors.secondary, textAlign: "center", maxWidth: 270 }
});

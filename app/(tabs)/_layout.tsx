import React from "react";
import { Tabs } from "expo-router";
import { Text } from "react-native";
import { colors } from "../../constants/theme";

function TabIcon({ symbol, focused }: { symbol: string; focused: boolean }) {
  return <Text style={{ fontSize: 20, color: focused ? colors.accent : colors.muted }}>{symbol}</Text>;
}

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: colors.accent,
      tabBarInactiveTintColor: colors.muted,
      tabBarStyle: {
        height: 68, paddingTop: 8, paddingBottom: 8,
        backgroundColor: "#FFFFFF", borderTopColor: colors.border,
        elevation: 0
      },
      tabBarLabelStyle: { fontSize: 11, fontWeight: "600" }
    }}>
      <Tabs.Screen name="index" options={{ title: "Карта", tabBarIcon: ({ focused }) => <TabIcon symbol="⌖" focused={focused} /> }} />
      <Tabs.Screen name="saved" options={{ title: "Мои места", tabBarIcon: ({ focused }) => <TabIcon symbol="♡" focused={focused} /> }} />
    </Tabs>
  );
}

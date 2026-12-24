import "../tasks/backgroundLocationTask";
import React from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { DatabaseProvider } from "../contexts/DatabaseContext";
import { LocationProvider } from "../contexts/LocationContext";
import { colors } from "../constants/theme";

export default function RootLayout() {
  return (
    <DatabaseProvider>
      <LocationProvider>
        <StatusBar style="dark" backgroundColor={colors.background} />
        <Stack screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: "slide_from_right"
        }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="marker/[id]" />
        </Stack>
      </LocationProvider>
    </DatabaseProvider>
  );
}

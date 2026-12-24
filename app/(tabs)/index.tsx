import React, { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Screen } from "../../components/Screen";
import { MapView, MapViewHandle } from "../../components/MapView";
import { useDatabase } from "../../contexts/DatabaseContext";
import { useLocationTracking } from "../../contexts/LocationContext";
import type { Marker } from "../../types";
import { colors, radius } from "../../constants/theme";
import { PROXIMITY_THRESHOLD_METERS } from "../../constants/location";

export default function MapScreen() {
  const router = useRouter();
  const { getMarkers, addMarker, isLoading } = useDatabase();
  const {
    location, errorMsg, notificationError, backgroundError,
    isTracking, isBackgroundEnabled, startTracking, stopTracking
  } = useLocationTracking();
  const [markers, setMarkers] = useState<Marker[]>([]);
  const [mapError, setMapError] = useState(false);
  const [trackingBusy, setTrackingBusy] = useState(false);
  const mapRef = useRef<MapViewHandle>(null);

  const refresh = useCallback(async () => {
    try {
      const rows = await getMarkers();
      setMarkers(rows);
      mapRef.current?.setMarkers(rows);
    } catch {
      Alert.alert("Не удалось загрузить места", "Проверьте состояние локальной базы данных.");
    }
  }, [getMarkers]);

  useEffect(() => { if (!isLoading) void refresh(); }, [isLoading, refresh]);

  const handleAdd = async (latitude: number, longitude: number) => {
    Alert.alert("Добавить место?", `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`, [
      { text: "Отмена", style: "cancel" },
      { text: "Добавить", onPress: async () => {
        try {
          const id = await addMarker(latitude, longitude);
          await refresh();
          router.push({ pathname: "/marker/[id]", params: { id: String(id) } });
        } catch {
          Alert.alert("Ошибка", "Не удалось сохранить маркер. Попробуйте ещё раз.");
        }
      }}
    ]);
  };

  const beginTracking = async (enableBackground: boolean) => {
    setTrackingBusy(true);
    try {
      await startTracking(enableBackground);
      if (enableBackground) {
        Alert.alert(
          "Геолокация включена",
          "PlaceNote будет проверять приближение к меткам и в фоне. Android покажет постоянное системное уведомление, пока работает GPS."
        );
      }
    } catch (cause) {
      Alert.alert("Не удалось включить геолокацию", cause instanceof Error ? cause.message : "Проверьте разрешения и настройки GPS.");
    } finally {
      setTrackingBusy(false);
    }
  };

  const handleLocationPress = () => {
    if (isTracking) {
      if (location) {
        mapRef.current?.focusUser(location.coords.latitude, location.coords.longitude);
      } else {
        Alert.alert("Ожидаем GPS", "Местоположение пока не получено. Проверьте, что службы геолокации включены.");
      }
      return;
    }

    Alert.alert(
      "Включить геолокацию",
      "PlaceNote покажет ваше положение и предупредит, когда вы окажетесь рядом с сохранённой точкой.",
      [
        { text: "Отмена", style: "cancel" },
        { text: "Только в приложении", onPress: () => { void beginTracking(false); } },
        { text: "Включить и в фоне", onPress: () => { void beginTracking(true); } }
      ]
    );
  };

  const userLocation = location ? {
    latitude: location.coords.latitude,
    longitude: location.coords.longitude,
    accuracy: location.coords.accuracy ?? 0
  } : null;

  return (
    <Screen style={styles.screen}>
      <View style={styles.mapArea}>
        <MapView
          ref={mapRef}
          markers={markers}
          userLocation={userLocation}
          onAddMarker={handleAdd}
          onOpenMarker={(id) => router.push({ pathname: "/marker/[id]", params: { id: String(id) } })}
          onMapError={() => setMapError(true)}
        />
        <View style={styles.topCard}>
          <View style={styles.brandRow}>
            <View style={styles.brandIcon}><Text style={styles.brandIconText}>⌖</Text></View>
            <View>
              <Text style={styles.brand}>PlaceNote</Text>
              <Text style={styles.subtitle}>Ваша карта воспоминаний</Text>
            </View>
          </View>
          <View style={styles.counter}><Text style={styles.counterText}>{markers.length} мест</Text></View>
        </View>

        <View style={styles.locationStatus}>
          <View style={[styles.statusDot, isTracking && styles.statusDotActive]} />
          <View style={styles.statusContent}>
            <Text style={styles.statusTitle}>{isTracking ? "Геолокация включена" : "Геолокация выключена"}</Text>
            <Text style={styles.statusSubtitle} numberOfLines={1}>
              {location
                ? `${location.coords.latitude.toFixed(5)}, ${location.coords.longitude.toFixed(5)} · радиус ${PROXIMITY_THRESHOLD_METERS} м`
                : isTracking ? "Получаем координаты…" : "Включите, чтобы видеть себя на карте"}
            </Text>
            {isBackgroundEnabled && <Text style={styles.backgroundLabel}>Фоновый режим активен</Text>}
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isTracking ? "Показать моё местоположение" : "Включить геолокацию"}
          disabled={trackingBusy}
          onPress={handleLocationPress}
          style={({ pressed }) => [styles.locationButton, pressed && styles.locationButtonPressed, trackingBusy && { opacity: 0.6 }]}
        >
          <Text style={styles.locationButtonIcon}>{isTracking ? "◎" : "⌖"}</Text>
        </Pressable>

        {isTracking && (
          <Pressable style={styles.stopButton} onPress={() => {
            Alert.alert("Остановить геолокацию?", "PlaceNote перестанет отслеживать ваше местоположение и проверять приближение к меткам.", [
              { text: "Продолжить", style: "cancel" },
              { text: "Остановить", style: "destructive", onPress: () => { void stopTracking(); } }
            ]);
          }}>
            <Text style={styles.stopText}>Остановить</Text>
          </Pressable>
        )}

        <View style={styles.hint}>
          <Text style={styles.hintIcon}>＋</Text>
          <Text style={styles.hintText}>Нажмите и удерживайте на карте, чтобы добавить место</Text>
        </View>
        {(mapError || errorMsg || notificationError || backgroundError) && (
          <View style={styles.error}>
            <Text style={styles.errorText}>
              {mapError ? "Не удалось загрузить карту. Проверьте подключение к интернету." : errorMsg || notificationError || backgroundError}
            </Text>
            {mapError && <Text style={styles.retry} onPress={() => { setMapError(false); void refresh(); }}>Повторить</Text>}
          </View>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingBottom: 0 },
  mapArea: { flex: 1, position: "relative" },
  topCard: { position: "absolute", top: 12, left: 16, right: 16, backgroundColor: "#FFFFFF", borderRadius: radius.large, padding: 14, flexDirection: "row", alignItems: "center", justifyContent: "space-between", elevation: 5, shadowColor: colors.shadow, shadowOpacity: 0.08, shadowRadius: 14, shadowOffset: { width: 0, height: 4 } },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: colors.accentSoft, alignItems: "center", justifyContent: "center" },
  brandIconText: { color: colors.accent, fontSize: 24 },
  brand: { color: colors.text, fontSize: 16, fontWeight: "800" },
  subtitle: { color: colors.secondary, fontSize: 11, marginTop: 2 },
  counter: { backgroundColor: colors.background, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8 },
  counterText: { color: colors.accent, fontWeight: "700", fontSize: 12 },
  locationStatus: { position: "absolute", top: 82, left: 16, right: 16, minHeight: 58, borderRadius: radius.medium, paddingHorizontal: 13, paddingVertical: 10, backgroundColor: "#FFFFFF", flexDirection: "row", alignItems: "center", gap: 10, elevation: 4, shadowColor: colors.shadow, shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 3 } },
  statusDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.muted },
  statusDotActive: { backgroundColor: "#4E9A70" },
  statusContent: { flex: 1 },
  statusTitle: { color: colors.text, fontSize: 12, fontWeight: "700" },
  statusSubtitle: { color: colors.secondary, fontSize: 10, marginTop: 3 },
  backgroundLabel: { color: colors.accent, fontSize: 9, fontWeight: "700", marginTop: 3 },
  locationButton: { position: "absolute", right: 18, bottom: 86, width: 52, height: 52, borderRadius: 18, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center", elevation: 5, shadowColor: colors.shadow, shadowOpacity: 0.1, shadowRadius: 12, shadowOffset: { width: 0, height: 3 }, borderWidth: 1, borderColor: colors.border },
  locationButtonPressed: { transform: [{ scale: 0.96 }], backgroundColor: colors.accentSoft },
  locationButtonIcon: { fontSize: 27, color: colors.accent, fontWeight: "500" },
  stopButton: { position: "absolute", right: 80, bottom: 99, backgroundColor: "#FFFFFF", borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8, elevation: 3 },
  stopText: { color: colors.danger, fontSize: 10, fontWeight: "700" },
  hint: { position: "absolute", bottom: 18, left: 18, right: 84, padding: 14, borderRadius: radius.medium, backgroundColor: "#FFFFFF", flexDirection: "row", alignItems: "center", gap: 10, elevation: 5, shadowColor: colors.shadow, shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 3 } },
  hintIcon: { color: colors.accent, fontSize: 23, fontWeight: "500" },
  hintText: { flex: 1, color: colors.secondary, fontSize: 12, lineHeight: 17 },
  error: { position: "absolute", top: 150, left: 18, right: 18, backgroundColor: "#FFF4F2", padding: 14, borderRadius: 16 },
  errorText: { color: colors.danger, fontSize: 11, lineHeight: 16 },
  retry: { color: colors.accent, fontWeight: "700", marginTop: 8 }
});

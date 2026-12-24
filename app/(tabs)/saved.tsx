import React, { useCallback, useEffect, useState } from "react";
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { Screen } from "../../components/Screen";
import { EmptyState } from "../../components/EmptyState";
import { useDatabase } from "../../contexts/DatabaseContext";
import type { Marker } from "../../types";
import { colors, radius } from "../../constants/theme";

export default function SavedScreen() {
  const router = useRouter();
  const { getMarkers } = useDatabase();
  const [markers, setMarkers] = useState<Marker[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try { setMarkers(await getMarkers()); }
    catch { Alert.alert("Ошибка", "Не удалось получить список мест."); }
    finally { setLoading(false); }
  }, [getMarkers]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  return (
    <Screen style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>ВАША КОЛЛЕКЦИЯ</Text>
        <Text style={styles.title}>Мои места</Text>
        <Text style={styles.subtitle}>Все точки, которые вы сохранили</Text>
      </View>
      {loading ? <Text style={styles.loading}>Загружаем места…</Text> :
        markers.length === 0 ?
          <EmptyState title="Здесь пока пусто" description="Добавьте первое место долгим нажатием на карте. Оно появится в вашей коллекции." icon="♡" /> :
          <FlatList
            data={markers}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
            renderItem={({ item, index }) => (
              <Pressable
                onPress={() => router.push({ pathname: "/marker/[id]", params: { id: String(item.id) } })}
                style={({ pressed }) => [styles.card, pressed && { opacity: 0.8, transform: [{ scale: 0.99 }] }]}
              >
                <View style={styles.pin}><Text style={styles.pinText}>⌖</Text></View>
                <View style={styles.cardInfo}>
                  <Text style={styles.cardTitle}>Место #{item.id}</Text>
                  <Text style={styles.coords}>{item.latitude.toFixed(5)}, {item.longitude.toFixed(5)}</Text>
                  <Text style={styles.date}>{new Date(item.created_at.replace(" ", "T") + (item.created_at.includes("Z") ? "" : "Z")).toLocaleDateString()}</Text>
                </View>
                <View style={styles.cardRight}>
                  <Text style={styles.photoCount}>▧ {item.imageCount ?? 0}</Text>
                  <Text style={styles.chevron}>›</Text>
                </View>
              </Pressable>
            )}
          />
      }
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingHorizontal: 20 },
  header: { paddingTop: 18, paddingBottom: 22 },
  eyebrow: { color: colors.accent, fontSize: 10, letterSpacing: 1.5, fontWeight: "800", marginBottom: 8 },
  title: { fontSize: 30, color: colors.text, fontWeight: "800", letterSpacing: -0.8 },
  subtitle: { color: colors.secondary, fontSize: 13, marginTop: 6 },
  loading: { color: colors.secondary, textAlign: "center", marginTop: 40 },
  list: { paddingBottom: 22, gap: 10 },
  card: { backgroundColor: colors.surface, borderRadius: radius.large, padding: 15, flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: colors.border },
  pin: { width: 46, height: 46, borderRadius: 16, backgroundColor: colors.accentSoft, alignItems: "center", justifyContent: "center" },
  pinText: { fontSize: 24, color: colors.accent },
  cardInfo: { flex: 1, marginLeft: 12 },
  cardTitle: { color: colors.text, fontSize: 14, fontWeight: "700" },
  coords: { color: colors.secondary, fontSize: 11, marginTop: 4 },
  date: { color: colors.muted, fontSize: 10, marginTop: 5 },
  cardRight: { alignItems: "flex-end", gap: 8 },
  photoCount: { color: colors.accent, fontSize: 11, fontWeight: "700" },
  chevron: { color: colors.muted, fontSize: 23 }
});

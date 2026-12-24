import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system/legacy";
import { Screen } from "../../components/Screen";
import { PrimaryButton } from "../../components/PrimaryButton";
import { EmptyState } from "../../components/EmptyState";
import { useDatabase } from "../../contexts/DatabaseContext";
import { notificationManager } from "../../services/NotificationManager";
import type { Marker, MarkerImage } from "../../types";
import { colors, radius } from "../../constants/theme";

export default function MarkerDetailsScreen() {
  const { id: rawId } = useLocalSearchParams<{ id: string }>();
  const id = Number(rawId);
  const router = useRouter();
  const { getMarker, getMarkerImages, addImage, deleteImage, deleteMarker } = useDatabase();
  const [marker, setMarker] = useState<Marker | null>(null);
  const [images, setImages] = useState<MarkerImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [m, pics] = await Promise.all([getMarker(id), getMarkerImages(id)]);
      setMarker(m);
      setImages(pics);
    } catch {
      Alert.alert("Ошибка", "Не удалось загрузить данные места.");
    } finally { setLoading(false); }
  }, [getMarker, getMarkerImages, id]);

  useEffect(() => { void load(); }, [load]);

  const addPhotos = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Нет доступа к фотографиям", "Разрешите PlaceNote доступ к выбранным фотографиям в настройках Android.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"], allowsMultipleSelection: true, quality: 0.9
      });
      if (result.canceled || !result.assets.length) return;

      setBusy(true);
      const directory = `${FileSystem.documentDirectory}place-images/`;
      await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
      for (let i = 0; i < result.assets.length; i++) {
        const asset = result.assets[i];
        const extension = asset.fileName?.split(".").pop()?.toLowerCase() || "jpg";
        const destination = `${directory}marker-${id}-${Date.now()}-${i}.${extension}`;
        await FileSystem.copyAsync({ from: asset.uri, to: destination });
        await addImage(id, destination);
      }
      await load();
    } catch (cause) {
      Alert.alert("Не удалось добавить фото", cause instanceof Error ? cause.message : "Попробуйте выбрать изображение ещё раз.");
    } finally { setBusy(false); }
  };

  const removePhoto = (photo: MarkerImage) => {
    Alert.alert("Удалить фотографию?", "Фотография будет удалена из карточки места.", [
      { text: "Отмена", style: "cancel" },
      { text: "Удалить", style: "destructive", onPress: async () => {
        try {
          await deleteImage(photo.id);
          await FileSystem.deleteAsync(photo.uri, { idempotent: true }).catch(() => undefined);
          await load();
        } catch { Alert.alert("Ошибка", "Не удалось удалить фотографию."); }
      }}
    ]);
  };

  const removePlace = () => {
    Alert.alert("Удалить место?", "Место и все связанные с ним записи фотографий будут удалены.", [
      { text: "Отмена", style: "cancel" },
      { text: "Удалить", style: "destructive", onPress: async () => {
        try {
          await deleteMarker(id);
          // Ошибка очистки системного уведомления не должна отменять
          // удаление уже сохранённого маркера и возврат на карту.
          await notificationManager.removeNotification(id).catch((cause) => {
            if (__DEV__) console.warn("[PlaceNote] Cannot dismiss marker notification:", cause);
          });
          for (const photo of images) await FileSystem.deleteAsync(photo.uri, { idempotent: true }).catch(() => undefined);
          router.replace("/(tabs)");
        } catch { Alert.alert("Ошибка", "Не удалось удалить место."); }
      }}
    ]);
  };

  if (loading) return <Screen><View style={styles.center}><ActivityIndicator color={colors.accent} /></View></Screen>;
  if (!marker) return <Screen><EmptyState title="Место не найдено" description="Возможно, оно было удалено." icon="⌖" /><Pressable onPress={() => router.back()}><Text style={styles.backText}>Вернуться назад</Text></Pressable></Screen>;

  return (
    <Screen style={styles.screen}>
      <View style={styles.nav}>
        <Pressable onPress={() => router.back()} style={styles.back}><Text style={styles.backGlyph}>‹</Text></Pressable>
        <Text style={styles.navTitle}>Детали места</Text>
        <Pressable onPress={removePlace}><Text style={styles.deleteTop}>Удалить</Text></Pressable>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <View style={styles.heroIcon}><Text style={styles.heroGlyph}>⌖</Text></View>
          <Text style={styles.placeTitle}>Место #{marker.id}</Text>
          <Text style={styles.placeSubtitle}>Сохранённая точка на вашей карте</Text>
        </View>
        <View style={styles.infoCard}>
          <Text style={styles.sectionLabel}>МЕСТОПОЛОЖЕНИЕ</Text>
          <View style={styles.coordRow}><Text style={styles.coordLabel}>Широта</Text><Text style={styles.coordValue}>{marker.latitude.toFixed(6)}</Text></View>
          <View style={styles.coordDivider} />
          <View style={styles.coordRow}><Text style={styles.coordLabel}>Долгота</Text><Text style={styles.coordValue}>{marker.longitude.toFixed(6)}</Text></View>
          <View style={styles.coordDivider} />
          <View style={styles.coordRow}><Text style={styles.coordLabel}>Создано</Text><Text style={styles.coordValue}>{marker.created_at}</Text></View>
        </View>
        <View style={styles.galleryHeader}>
          <View><Text style={styles.sectionTitle}>Фотографии</Text><Text style={styles.gallerySubtitle}>{images.length} изображений</Text></View>
          <Text style={styles.gallerySymbol}>▧</Text>
        </View>
        {images.length === 0 ? (
          <View style={styles.emptyGallery}><EmptyState title="Пока нет фотографий" description="Добавьте снимки, чтобы сохранить воспоминания об этом месте." icon="▧" /></View>
        ) : (
          <View style={styles.gallery}>
            {images.map(photo => (
              <View key={photo.id} style={styles.photoWrap}>
                <Image source={{ uri: photo.uri }} style={styles.photo} />
                <Pressable onPress={() => removePhoto(photo)} style={styles.photoDelete}><Text style={styles.photoDeleteText}>×</Text></Pressable>
              </View>
            ))}
          </View>
        )}
        <PrimaryButton title={busy ? "Добавляем…" : "＋  Добавить изображение"} onPress={addPhotos} disabled={busy} style={styles.addButton} />
        {busy && <ActivityIndicator color={colors.accent} style={{ marginTop: 12 }} />}
        <Text style={styles.footerNote}>Фотографии и координаты хранятся локально на вашем устройстве.</Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingHorizontal: 18 },
  nav: { height: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  back: { width: 40, height: 40, borderRadius: 14, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  backGlyph: { color: colors.text, fontSize: 30, lineHeight: 32 },
  navTitle: { color: colors.text, fontSize: 15, fontWeight: "700" },
  deleteTop: { color: colors.danger, fontSize: 12, fontWeight: "700", padding: 8 },
  content: { paddingBottom: 32 },
  hero: { alignItems: "center", paddingTop: 18, paddingBottom: 24 },
  heroIcon: { width: 66, height: 66, borderRadius: 23, backgroundColor: colors.accentSoft, alignItems: "center", justifyContent: "center", marginBottom: 12 },
  heroGlyph: { color: colors.accent, fontSize: 34 },
  placeTitle: { color: colors.text, fontSize: 23, fontWeight: "800" },
  placeSubtitle: { color: colors.secondary, fontSize: 12, marginTop: 5 },
  infoCard: { backgroundColor: "#FFFFFF", borderRadius: radius.large, padding: 18, borderWidth: 1, borderColor: colors.border },
  sectionLabel: { color: colors.accent, fontSize: 10, fontWeight: "800", letterSpacing: 1.2, marginBottom: 14 },
  coordRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 9 },
  coordLabel: { color: colors.secondary, fontSize: 12 },
  coordValue: { color: colors.text, fontSize: 12, fontWeight: "600" },
  coordDivider: { height: 1, backgroundColor: colors.border },
  galleryHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 26, marginBottom: 14 },
  sectionTitle: { color: colors.text, fontSize: 18, fontWeight: "800" },
  gallerySubtitle: { color: colors.secondary, fontSize: 11, marginTop: 4 },
  gallerySymbol: { color: colors.accent, fontSize: 23 },
  emptyGallery: { backgroundColor: "#FFFFFF", borderRadius: radius.large, minHeight: 190, borderWidth: 1, borderColor: colors.border },
  gallery: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  photoWrap: { width: "48%", aspectRatio: 1, borderRadius: 18, overflow: "hidden", backgroundColor: colors.border, position: "relative" },
  photo: { width: "100%", height: "100%" },
  photoDelete: { position: "absolute", top: 8, right: 8, width: 28, height: 28, borderRadius: 14, backgroundColor: "#FFFFFFEE", alignItems: "center", justifyContent: "center" },
  photoDeleteText: { color: colors.danger, fontSize: 22, lineHeight: 24 },
  addButton: { marginTop: 20 },
  footerNote: { color: colors.muted, fontSize: 10, textAlign: "center", lineHeight: 16, marginTop: 16, paddingHorizontal: 16 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  backText: { textAlign: "center", color: colors.accent, fontWeight: "700" }
});

import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import type { Marker, ActiveNotification } from "../types";
import { PROXIMITY_THRESHOLD_METERS } from "../constants/location";
import { calculateDistance } from "../utils/distance";

export const PROXIMITY_CHANNEL_ID = "proximity-alerts";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false
  })
});

class NotificationManager {
  private activeNotifications = new Map<number, ActiveNotification>();
  private pendingMarkers = new Set<number>();
  private initialized = false;
  private permissionGranted: boolean | null = null;

  async initialize(): Promise<void> {
    if (this.initialized) return;

    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync(PROXIMITY_CHANNEL_ID, {
        name: "Уведомления о местах рядом",
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 150, 250],
        lightColor: "#557B68"
      });
    }

    // Восстанавливаем активное состояние из уведомлений, которые ОС всё ещё показывает.
    const [presented, scheduled] = await Promise.all([
      Notifications.getPresentedNotificationsAsync(),
      Notifications.getAllScheduledNotificationsAsync()
    ]);

    for (const notification of presented) {
      const markerId = Number(notification.request.content.data?.markerId);
      if (Number.isInteger(markerId) && markerId > 0) {
        this.activeNotifications.set(markerId, {
          markerId,
          notificationId: notification.request.identifier,
          timestamp: Date.now()
        });
      }
    }
    for (const notification of scheduled) {
      const markerId = Number(notification.content.data?.markerId);
      if (Number.isInteger(markerId) && markerId > 0 && !this.activeNotifications.has(markerId)) {
        this.activeNotifications.set(markerId, {
          markerId,
          notificationId: notification.identifier,
          timestamp: Date.now()
        });
      }
    }
    this.initialized = true;
  }

  async requestPermission(): Promise<boolean> {
    try {
      await this.initialize();
      const current = await Notifications.getPermissionsAsync();
      if (current.granted || current.status === "granted") {
        this.permissionGranted = true;
        return true;
      }
      const requested = await Notifications.requestPermissionsAsync();
      const granted = requested.granted || requested.status === "granted";
      this.permissionGranted = granted;
      return granted;
    } catch (error) {
      if (__DEV__) console.warn("[PlaceNote] Notification permission error:", error);
      this.permissionGranted = false;
      return false;
    }
  }

  async showNotification(marker: Marker): Promise<void> {
    await this.initialize();
    if (this.permissionGranted !== true) {
      const permissions = await Notifications.getPermissionsAsync();
      this.permissionGranted = permissions.granted || permissions.status === "granted";
    }
    if (!this.permissionGranted) return;
    if (this.activeNotifications.has(marker.id) || this.pendingMarkers.has(marker.id)) return;

    this.pendingMarkers.add(marker.id);
    try {
      const notificationId = await Notifications.scheduleNotificationAsync({
        content: {
          title: "Вы рядом с меткой!",
          body: `Вы находитесь рядом с сохранённой точкой №${marker.id}.`,
          data: { markerId: marker.id }
        },
        // Android: используем созданный канал; объект channel-aware trigger
        // также доставляет уведомление немедленно. На iOS trigger:null — immediate.
        trigger: Platform.OS === "android"
          ? { channelId: PROXIMITY_CHANNEL_ID }
          : null
      });
      this.activeNotifications.set(marker.id, {
        markerId: marker.id,
        notificationId,
        timestamp: Date.now()
      });
    } catch (error) {
      if (__DEV__) console.warn("[PlaceNote] Cannot schedule notification:", error);
      throw error;
    } finally {
      this.pendingMarkers.delete(marker.id);
    }
  }

  async removeNotification(markerId: number): Promise<void> {
    // В том числе инициализируем менеджер при удалении метки сразу после
    // перезапуска приложения, чтобы восстановить notificationId из системного трея.
    await this.initialize();
    const active = this.activeNotifications.get(markerId);
    if (!active) return;

    // Уведомление с trigger:null уже могло попасть в системный трей:
    // cancelScheduledNotification само по себе его оттуда не удаляет.
    await Promise.allSettled([
      Notifications.cancelScheduledNotificationAsync(active.notificationId),
      Notifications.dismissNotificationAsync(active.notificationId)
    ]);
    this.activeNotifications.delete(markerId);
  }

  async checkProximity(
    latitude: number,
    longitude: number,
    markers: Marker[]
  ): Promise<void> {
    await this.initialize();
    const markerIds = new Set(markers.map(marker => marker.id));

    for (const marker of markers) {
      const distance = calculateDistance(
        latitude, longitude, marker.latitude, marker.longitude
      );
      if (distance <= PROXIMITY_THRESHOLD_METERS) {
        await this.showNotification(marker);
      } else {
        await this.removeNotification(marker.id);
      }
    }

    // Убираем оповещения для меток, которые пользователь удалил.
    for (const markerId of this.activeNotifications.keys()) {
      if (!markerIds.has(markerId)) await this.removeNotification(markerId);
    }
  }

  getActiveCount(): number {
    return this.activeNotifications.size;
  }
}

export const notificationManager = new NotificationManager();

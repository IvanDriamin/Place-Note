import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import { initializeDatabase } from "../database/schema";
import { listMarkers } from "../database/markerRepository";
import { LOCATION_TASK_NAME } from "../constants/location";
import { notificationManager } from "../services/NotificationManager";

interface BackgroundLocationTaskData {
  locations: Location.LocationObject[];
}

// Задача объявляется на уровне модуля, чтобы Expo мог зарегистрировать её
// до монтирования экранов и вызвать при поступлении фонового GPS-события.
TaskManager.defineTask<BackgroundLocationTaskData>(
  LOCATION_TASK_NAME,
  async ({ data, error }) => {
    if (error) {
      if (__DEV__) console.warn("[PlaceNote] Background location task:", error.message);
      return;
    }

    const latestLocation = data?.locations?.[data.locations.length - 1];
    if (!latestLocation) return;

    let db: Awaited<ReturnType<typeof initializeDatabase>> | null = null;
    try {
      db = await initializeDatabase();
      const markers = await listMarkers(db);
      await notificationManager.checkProximity(
        latestLocation.coords.latitude,
        latestLocation.coords.longitude,
        markers
      );
    } catch (cause) {
      if (__DEV__) console.warn("[PlaceNote] Background proximity check failed:", cause);
    } finally {
      if (db) await db.closeAsync().catch(() => undefined);
    }
  }
);

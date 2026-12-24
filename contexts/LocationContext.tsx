import React, {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState
} from "react";
import { AppState, Platform } from "react-native";
import * as Location from "expo-location";
import type { LocationObject, LocationSubscription } from "expo-location";
import { useDatabase } from "./DatabaseContext";
import { LOCATION_CONFIG, LOCATION_TASK_NAME } from "../constants/location";
import { notificationManager } from "../services/NotificationManager";

interface LocationContextValue {
  location: LocationObject | null;
  errorMsg: string | null;
  notificationError: string | null;
  backgroundError: string | null;
  isTracking: boolean;
  isBackgroundEnabled: boolean;
  startTracking: (enableBackground: boolean) => Promise<void>;
  stopTracking: () => Promise<void>;
}

const LocationContext = createContext<LocationContextValue | undefined>(undefined);

export function LocationProvider({ children }: { children: React.ReactNode }) {
  const { getMarkers } = useDatabase();
  const [location, setLocation] = useState<LocationObject | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notificationError, setNotificationError] = useState<string | null>(null);
  const [backgroundError, setBackgroundError] = useState<string | null>(null);
  const [isTracking, setIsTracking] = useState(false);
  const [isBackgroundEnabled, setIsBackgroundEnabled] = useState(false);
  const subscriptionRef = useRef<LocationSubscription | null>(null);
  const notificationAllowedRef = useRef(false);
  const trackingRef = useRef(false);

  const handleLocation = useCallback(async (nextLocation: LocationObject) => {
    setLocation(nextLocation);
    setErrorMsg(null);
    if (!notificationAllowedRef.current) return;
    try {
      const markers = await getMarkers();
      await notificationManager.checkProximity(
        nextLocation.coords.latitude,
        nextLocation.coords.longitude,
        markers
      );
    } catch (cause) {
      if (__DEV__) console.warn("[PlaceNote] Proximity check failed:", cause);
      setNotificationError("Не удалось проверить расстояния до сохранённых мест.");
    }
  }, [getMarkers]);

  const attachForegroundWatcher = useCallback(async () => {
    if (subscriptionRef.current) return;
    subscriptionRef.current = await Location.watchPositionAsync(
      {
        accuracy: LOCATION_CONFIG.accuracy,
        timeInterval: LOCATION_CONFIG.timeInterval,
        distanceInterval: LOCATION_CONFIG.distanceInterval
      },
      position => { void handleLocation(position); },
      reason => setErrorMsg(`Не удалось получить геолокацию: ${reason}`)
    );
  }, [handleLocation]);

  const startTracking = useCallback(async (enableBackground: boolean) => {
    setErrorMsg(null);
    setNotificationError(null);
    setBackgroundError(null);

    try {
      const servicesEnabled = await Location.hasServicesEnabledAsync();
      if (!servicesEnabled) throw new Error("На устройстве выключены службы геолокации. Включите GPS в настройках Android.");

      const foregroundPermission = await Location.requestForegroundPermissionsAsync();
      if (foregroundPermission.status !== "granted") {
        throw new Error("Доступ к местоположению не разрешён. Разрешите геолокацию в настройках приложения.");
      }

      notificationAllowedRef.current = await notificationManager.requestPermission();
      if (!notificationAllowedRef.current) {
        setNotificationError("Разрешение на уведомления не выдано. Геолокация работает, но уведомления отключены.");
      }

      if (enableBackground && Platform.OS === "android") {
        try {
          const backgroundPermission = await Location.requestBackgroundPermissionsAsync();
          if (backgroundPermission.status === "granted") {
            const alreadyStarted = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK_NAME);
            if (!alreadyStarted) {
              await Location.startLocationUpdatesAsync(LOCATION_TASK_NAME, {
                accuracy: LOCATION_CONFIG.accuracy,
                timeInterval: LOCATION_CONFIG.timeInterval,
                distanceInterval: LOCATION_CONFIG.distanceInterval,
                foregroundService: {
                  notificationTitle: "PlaceNote — отслеживание мест",
                  notificationBody: "Геолокация работает, чтобы сообщать о сохранённых местах рядом.",
                  notificationColor: "#557B68",
                  killServiceOnDestroy: true
                }
              });
            }
            setIsBackgroundEnabled(true);
          } else {
            setBackgroundError("Фоновая геолокация не разрешена. Отслеживание продолжится, пока приложение открыто.");
            setIsBackgroundEnabled(false);
          }
        } catch (cause) {
          setBackgroundError(cause instanceof Error ? cause.message : "Не удалось включить фоновое отслеживание.");
          setIsBackgroundEnabled(false);
        }
      } else {
        setIsBackgroundEnabled(false);
      }

      await attachForegroundWatcher();
      trackingRef.current = true;
      setIsTracking(true);

      try {
        const lastKnown = await Location.getLastKnownPositionAsync({
          maxAge: 60_000,
          requiredAccuracy: 2_000
        });
        if (lastKnown) await handleLocation(lastKnown);
        const current = await Location.getCurrentPositionAsync({ accuracy: LOCATION_CONFIG.accuracy });
        await handleLocation(current);
      } catch (cause) {
        setErrorMsg(cause instanceof Error ? cause.message : "Не удалось определить текущее местоположение.");
      }
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Ошибка геолокации.";
      setErrorMsg(message);
      throw cause instanceof Error ? cause : new Error(message);
    }
  }, [attachForegroundWatcher, handleLocation]);

  const stopTracking = useCallback(async () => {
    subscriptionRef.current?.remove();
    subscriptionRef.current = null;
    trackingRef.current = false;
    setIsTracking(false);
    setIsBackgroundEnabled(false);
    try {
      if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK_NAME)) {
        await Location.stopLocationUpdatesAsync(LOCATION_TASK_NAME);
      }
    } catch (cause) {
      if (__DEV__) console.warn("[PlaceNote] Cannot stop background tracking:", cause);
      setBackgroundError("Не удалось остановить фоновое отслеживание. Проверьте настройки приложения.");
    }
  }, []);

  // Возобновляем ранее включённую фоновую задачу после повторного открытия приложения.
  useEffect(() => {
    let mounted = true;
    const restore = async () => {
      try {
        const registered = await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK_NAME);
        if (!registered || !mounted) return;
        const permission = await Location.getForegroundPermissionsAsync();
        if (!permission.granted || !mounted) return;
        await notificationManager.initialize();
        const notificationPermission = await notificationManager.requestPermission();
        notificationAllowedRef.current = notificationPermission;
        if (mounted) {
          setIsTracking(true);
          setIsBackgroundEnabled(true);
          trackingRef.current = true;
          await attachForegroundWatcher();
          if (!mounted) {
            subscriptionRef.current?.remove();
            subscriptionRef.current = null;
            return;
          }
          const lastKnown = await Location.getLastKnownPositionAsync();
          if (lastKnown && mounted) await handleLocation(lastKnown);
        }
      } catch (cause) {
        if (__DEV__) console.warn("[PlaceNote] Cannot restore location tracking:", cause);
      }
    };
    void restore();
    return () => {
      mounted = false;
      subscriptionRef.current?.remove();
      subscriptionRef.current = null;
    };
  }, [attachForegroundWatcher, handleLocation]);

  // После возврата из фона сразу обновляем координаты, не ожидая следующего GPS-интервала.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", async state => {
      if (state !== "active" || !trackingRef.current) return;
      try {
        const current = await Location.getCurrentPositionAsync({ accuracy: LOCATION_CONFIG.accuracy });
        await handleLocation(current);
      } catch (cause) {
        if (__DEV__) console.warn("[PlaceNote] Cannot refresh location on resume:", cause);
      }
    });
    return () => subscription.remove();
  }, [handleLocation]);

  const value = useMemo<LocationContextValue>(() => ({
    location,
    errorMsg,
    notificationError,
    backgroundError,
    isTracking,
    isBackgroundEnabled,
    startTracking,
    stopTracking
  }), [location, errorMsg, notificationError, backgroundError, isTracking, isBackgroundEnabled, startTracking, stopTracking]);

  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
}

export function useLocationTracking() {
  const context = useContext(LocationContext);
  if (!context) throw new Error("useLocationTracking должен использоваться внутри LocationProvider.");
  return context;
}

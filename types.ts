import type * as Location from "expo-location";

export interface Marker {
  id: number;
  latitude: number;
  longitude: number;
  created_at: string;
  imageCount?: number;
}

export interface MarkerImage {
  id: number;
  marker_id: number;
  uri: string;
  created_at: string;
}

export type RootStackParamList = {
  "/": undefined;
  "/marker/[id]": { id: string };
};

export interface MapMessage {
  type: "add-marker" | "open-marker";
  latitude?: number;
  longitude?: number;
  id?: number;
}

export interface LocationConfig {
  accuracy: Location.Accuracy;
  timeInterval: number;
  distanceInterval: number;
}

export interface LocationState {
  location: Location.LocationObject | null;
  errorMsg: string | null;
}

export interface ActiveNotification {
  markerId: number;
  notificationId: string;
  timestamp: number;
}

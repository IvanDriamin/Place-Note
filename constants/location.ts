import * as Location from "expo-location";
import type { LocationConfig } from "../types";

export const LOCATION_TASK_NAME = "placenote-background-location";
export const PROXIMITY_THRESHOLD_METERS = 100;

export const LOCATION_CONFIG: LocationConfig = {
  accuracy: Location.Accuracy.Balanced,
  timeInterval: 5000,
  distanceInterval: 5
};

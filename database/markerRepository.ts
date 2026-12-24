import type * as SQLite from "expo-sqlite";
import type { Marker, MarkerImage } from "../types";

export async function createMarker(
  db: SQLite.SQLiteDatabase,
  latitude: number,
  longitude: number
): Promise<number> {
  const result = await db.runAsync(
    "INSERT INTO markers (latitude, longitude) VALUES (?, ?);",
    latitude,
    longitude
  );
  return result.lastInsertRowId;
}

export async function removeMarker(
  db: SQLite.SQLiteDatabase,
  id: number
): Promise<void> {
  await db.withTransactionAsync(async () => {
    // ON DELETE CASCADE removes all rows in marker_images.
    await db.runAsync("DELETE FROM markers WHERE id = ?;", id);
  });
}

export async function listMarkers(db: SQLite.SQLiteDatabase): Promise<Marker[]> {
  return db.getAllAsync<Marker>(`
    SELECT m.id, m.latitude, m.longitude, m.created_at,
      COUNT(i.id) AS imageCount
    FROM markers m
    LEFT JOIN marker_images i ON i.marker_id = m.id
    GROUP BY m.id
    ORDER BY m.created_at DESC, m.id DESC;
  `);
}

export async function createImage(
  db: SQLite.SQLiteDatabase,
  markerId: number,
  uri: string
): Promise<void> {
  await db.runAsync(
    "INSERT INTO marker_images (marker_id, uri) VALUES (?, ?);",
    markerId,
    uri
  );
}

export async function removeImage(
  db: SQLite.SQLiteDatabase,
  id: number
): Promise<void> {
  await db.runAsync("DELETE FROM marker_images WHERE id = ?;", id);
}

export async function listMarkerImages(
  db: SQLite.SQLiteDatabase,
  markerId: number
): Promise<MarkerImage[]> {
  return db.getAllAsync<MarkerImage>(
    "SELECT id, marker_id, uri, created_at FROM marker_images WHERE marker_id = ? ORDER BY created_at DESC, id DESC;",
    markerId
  );
}

export async function findMarker(
  db: SQLite.SQLiteDatabase,
  id: number
): Promise<Marker | null> {
  return (await db.getFirstAsync<Marker>(
    "SELECT id, latitude, longitude, created_at FROM markers WHERE id = ?;",
    id
  )) ?? null;
}

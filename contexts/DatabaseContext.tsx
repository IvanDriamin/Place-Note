import React, {
  createContext, useCallback, useContext, useEffect, useMemo, useState
} from "react";
import * as SQLite from "expo-sqlite";
import type { Marker, MarkerImage } from "../types";
import { initializeDatabase } from "../database/schema";
import {
  createImage, createMarker, findMarker, listMarkerImages, listMarkers,
  removeImage, removeMarker
} from "../database/markerRepository";

interface DatabaseContextValue {
  isLoading: boolean;
  error: Error | null;
  clearError: () => void;
  addMarker: (latitude: number, longitude: number) => Promise<number>;
  deleteMarker: (id: number) => Promise<void>;
  getMarkers: () => Promise<Marker[]>;
  getMarker: (id: number) => Promise<Marker | null>;
  addImage: (markerId: number, uri: string) => Promise<void>;
  deleteImage: (id: number) => Promise<void>;
  getMarkerImages: (markerId: number) => Promise<MarkerImage[]>;
}

const DatabaseContext = createContext<DatabaseContextValue | undefined>(undefined);

export function DatabaseProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<SQLite.SQLiteDatabase | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let active = true;
    let opened: SQLite.SQLiteDatabase | null = null;

    initializeDatabase()
      .then((database) => {
        opened = database;
        if (active) setDb(database);
        else void database.closeAsync();
      })
      .catch((cause: unknown) => {
        const next = cause instanceof Error ? cause : new Error(String(cause));
        if (active) setError(next);
        if (__DEV__) console.error("[PlaceNote] Database initialization:", next);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
      if (opened) void opened.closeAsync();
    };
  }, []);

  const run = useCallback(async <T,>(operation: string, task: (database: SQLite.SQLiteDatabase) => Promise<T>) => {
    if (!db) throw new Error("База данных ещё не готова.");
    try {
      const result = await task(db);
      if (__DEV__) console.info(`[PlaceNote DB] ${operation}: OK`);
      setError(null);
      return result;
    } catch (cause) {
      const next = cause instanceof Error ? cause : new Error(String(cause));
      setError(next);
      if (__DEV__) console.error(`[PlaceNote DB] ${operation}:`, next);
      throw next;
    }
  }, [db]);

  const value = useMemo<DatabaseContextValue>(() => ({
    isLoading,
    error,
    clearError: () => setError(null),
    addMarker: (lat, lon) => run("addMarker", d => createMarker(d, lat, lon)),
    deleteMarker: id => run("deleteMarker", d => removeMarker(d, id)),
    getMarkers: () => run("getMarkers", listMarkers),
    getMarker: id => run("getMarker", d => findMarker(d, id)),
    addImage: (markerId, uri) => run("addImage", d => createImage(d, markerId, uri)),
    deleteImage: id => run("deleteImage", d => removeImage(d, id)),
    getMarkerImages: id => run("getMarkerImages", d => listMarkerImages(d, id))
  }), [isLoading, error, run]);

  return <DatabaseContext.Provider value={value}>{children}</DatabaseContext.Provider>;
}

export function useDatabase() {
  const context = useContext(DatabaseContext);
  if (!context) throw new Error("useDatabase должен использоваться внутри DatabaseProvider.");
  return context;
}

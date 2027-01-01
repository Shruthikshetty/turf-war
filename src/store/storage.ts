import { Platform } from "react-native";
import { File, Paths } from "expo-file-system";
import type { StateStorage } from "zustand/middleware";

function toFileName(key: string): string {
  const safe = key.replace(/[^a-zA-Z0-9_-]/g, "_");
  return `${safe}.json`;
}

/**
 * Cross-platform JSON storage adapter for Zustand persist.
 * - Native (iOS/Android): stores a JSON file inside Paths.document via expo-file-system.
 * - Web: uses localStorage.
 *
 * Swap this single file later if migrating to AsyncStorage or SQLite.
 */
export const appStorage: StateStorage = {
  getItem: async (name: string): Promise<string | null> => {
    try {
      if (Platform.OS === "web") {
        if (typeof window === "undefined" || !window.localStorage) {
          return null;
        }
        return window.localStorage.getItem(name);
      }

      const file = new File(Paths.document, toFileName(name));
      if (!file.exists) {
        return null;
      }
      return await file.text();
    } catch {
      return null;
    }
  },

  setItem: async (name: string, value: string): Promise<void> => {
    try {
      if (Platform.OS === "web") {
        if (typeof window === "undefined" || !window.localStorage) {
          return;
        }
        window.localStorage.setItem(name, value);
        return;
      }

      const file = new File(Paths.document, toFileName(name));
      if (!file.exists) {
        file.create({ intermediates: true, overwrite: true });
      }
      await file.write(value);
    } catch {
      // Ignore write failures so gameplay never crashes
    }
  },

  removeItem: async (name: string): Promise<void> => {
    try {
      if (Platform.OS === "web") {
        if (typeof window === "undefined" || !window.localStorage) {
          return;
        }
        window.localStorage.removeItem(name);
        return;
      }

      const file = new File(Paths.document, toFileName(name));
      if (file.exists) {
        file.delete();
      }
    } catch {
      // Ignore delete failures
    }
  },
};

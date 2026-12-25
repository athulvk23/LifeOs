import { useState, useEffect } from "react";
import { APP_STORAGE_VERSION } from "../config/storage";

export function usePersisted(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      const stored = localStorage.getItem(key);
      if (stored === null) return initial;
      const parsed = JSON.parse(stored);
      return parsed;
    } catch (e) {
      console.error(`Failed to load ${key}:`, e);
      return initial;
    }
  });
  const loaded = true;

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.error(`Failed to save ${key}:`, e);
    }
  }, [key, value]);

  return [value, setValue, loaded];
}

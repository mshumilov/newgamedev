import {
  SCHEMA_VERSION,
  SCHEMA_VERSION_PREV,
  type GameStateSnapshot,
  parseGameStateSnapshot,
} from "../gameTypes.js";
import type { GamePersistence, SaveResult } from "./gamePersistence.js";

const STORAGE_KEY = "onboarding-browser-game-save-v1";

interface PersistedSlot extends GameStateSnapshot {
  v: typeof SCHEMA_VERSION | typeof SCHEMA_VERSION_PREV;
}

export function createLocalGamePersistence(): GamePersistence {
  return {
    async load(): Promise<GameStateSnapshot | null> {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
          return null;
        }
        const data = JSON.parse(raw) as unknown;
        if (!data || typeof data !== "object") {
          return null;
        }
        const o = data as Record<string, unknown>;
        if (o.v !== SCHEMA_VERSION && o.v !== SCHEMA_VERSION_PREV) {
          return null;
        }
        return parseGameStateSnapshot(o);
      } catch {
        return null;
      }
    },
    async save(snapshot: GameStateSnapshot): Promise<SaveResult> {
      try {
        const payload: PersistedSlot = { v: SCHEMA_VERSION, ...snapshot };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
        return { ok: true };
      } catch {
        return { ok: false, kind: "unknown" };
      }
    },
    async clear(): Promise<void> {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        /* ignore */
      }
    },
  };
}

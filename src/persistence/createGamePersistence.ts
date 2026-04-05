import { wrapPersistenceWithDevTiming } from "../dev/devGameObservability.js";
import type { GamePersistence } from "./gamePersistence.js";
import { createLocalGamePersistence } from "./localGamePersistence.js";
import { createRemoteGamePersistence } from "./remoteGamePersistence.js";

export type GameSaveMode = "local" | "remote";

function envMode(): GameSaveMode {
  const raw = import.meta.env.VITE_GAME_SAVE_MODE;
  return raw === "remote" ? "remote" : "local";
}

/**
 * Фабрика персистентности: по умолчанию `localStorage` (как раньше).
 * `VITE_GAME_SAVE_MODE=remote` — HTTP к dev stub (`VITE_GAME_SAVE_API_BASE`, по умолчанию `/api`).
 */
export function createGamePersistence(): GamePersistence {
  const mode = envMode();
  const inner: GamePersistence =
    mode === "remote"
      ? createRemoteGamePersistence({
          baseUrl:
            typeof import.meta.env.VITE_GAME_SAVE_API_BASE === "string"
              ? import.meta.env.VITE_GAME_SAVE_API_BASE
              : "/api",
          playerId:
            typeof import.meta.env.VITE_GAME_SAVE_PLAYER_ID === "string"
              ? import.meta.env.VITE_GAME_SAVE_PLAYER_ID
              : "dev-player",
          slotId:
            typeof import.meta.env.VITE_GAME_SAVE_SLOT_ID === "string"
              ? import.meta.env.VITE_GAME_SAVE_SLOT_ID
              : "default",
          tokenStorageKey:
            typeof import.meta.env.VITE_GAME_SAVE_TOKEN_STORAGE_KEY === "string"
              ? import.meta.env.VITE_GAME_SAVE_TOKEN_STORAGE_KEY
              : undefined,
        })
      : createLocalGamePersistence();

  return import.meta.env.DEV
    ? wrapPersistenceWithDevTiming(inner, { mode })
    : inner;
}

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
  if (envMode() === "remote") {
    const base =
      typeof import.meta.env.VITE_GAME_SAVE_API_BASE === "string"
        ? import.meta.env.VITE_GAME_SAVE_API_BASE
        : "/api";
    const playerId =
      typeof import.meta.env.VITE_GAME_SAVE_PLAYER_ID === "string"
        ? import.meta.env.VITE_GAME_SAVE_PLAYER_ID
        : "dev-player";
    const slotId =
      typeof import.meta.env.VITE_GAME_SAVE_SLOT_ID === "string"
        ? import.meta.env.VITE_GAME_SAVE_SLOT_ID
        : "default";
    const tokenStorageKey =
      typeof import.meta.env.VITE_GAME_SAVE_TOKEN_STORAGE_KEY === "string"
        ? import.meta.env.VITE_GAME_SAVE_TOKEN_STORAGE_KEY
        : undefined;
    return createRemoteGamePersistence({
      baseUrl: base,
      playerId,
      slotId,
      tokenStorageKey,
    });
  }
  return createLocalGamePersistence();
}

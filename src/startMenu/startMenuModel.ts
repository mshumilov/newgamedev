import type { GameStateSnapshot } from "../gameTypes.js";

/** Загрузка сохранения при открытии меню завершена или ещё идёт / сбой. */
export type StartMenuLoadPhase = "loading" | "ready" | "load_failed";

/**
 * Состояние стартового меню без привязки к DOM: фаза загрузки и снимок сохранения (если есть).
 */
export interface StartMenuModel {
  loadPhase: StartMenuLoadPhase;
  /** Снимок для «Продолжить»; `null` если сохранения нет или сброшено. */
  cachedSave: GameStateSnapshot | null;
}

export function initialStartMenuModel(): StartMenuModel {
  return { loadPhase: "loading", cachedSave: null };
}

export function modelAfterSaveResolved(
  saved: GameStateSnapshot | null,
): StartMenuModel {
  return {
    loadPhase: "ready",
    cachedSave: saved,
  };
}

export function modelAfterLoadError(): StartMenuModel {
  return {
    loadPhase: "load_failed",
    cachedSave: null,
  };
}

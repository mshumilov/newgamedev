import type { GameStateSnapshot } from "../gameTypes.js";
import type { SaveErrorKind } from "../persistence/gamePersistence.js";

/** Загрузка сохранения при открытии меню завершена или ещё идёт / сбой. */
export type StartMenuLoadPhase = "loading" | "ready" | "load_failed";

/**
 * Состояние стартового меню без привязки к DOM: фаза загрузки и снимок сохранения (если есть).
 */
export interface StartMenuModel {
  loadPhase: StartMenuLoadPhase;
  /** Снимок для «Продолжить»; `null` если сохранения нет или сброшено. */
  cachedSave: GameStateSnapshot | null;
  /** При `load_failed` и remote — класс ошибки для текста в тоне `saveErrorHint` / [NEWAAAAA-42]. */
  loadErrorKind?: SaveErrorKind;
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

export function modelAfterLoadError(
  kind: SaveErrorKind = "unknown",
): StartMenuModel {
  return {
    loadPhase: "load_failed",
    cachedSave: null,
    loadErrorKind: kind,
  };
}

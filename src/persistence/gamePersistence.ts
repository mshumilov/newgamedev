import type { GameStateSnapshot } from "../gameTypes.js";

/** Класс ошибки сохранения/загрузки без привязки к HTTP-коду в UI. */
export type SaveErrorKind =
  | "network"
  | "auth"
  | "unavailable"
  | "offline"
  | "unknown";

export type SaveResult =
  | { ok: true }
  | { ok: false; kind: SaveErrorKind };

export class PersistenceLoadError extends Error {
  constructor(
    message: string,
    readonly kind: SaveErrorKind = "unknown",
  ) {
    super(message);
    this.name = "PersistenceLoadError";
  }
}

export interface GamePersistence {
  load(): Promise<GameStateSnapshot | null>;
  save(snapshot: GameStateSnapshot): Promise<SaveResult>;
  clear(): Promise<void>;
}

/**
 * Общий контракт состояния игры и обёртки для серверных сейвов (NEWAAAAA-8).
 * Используется клиентом и (через импорт в Vite-плагине) stub backend в dev.
 */

export const SCHEMA_VERSION = 2 as const;

/** Предыдущая версия локального слота (`localGamePersistence`) для миграции. */
export const SCHEMA_VERSION_PREV = 1 as const;

export type Phase = "ready" | "playing" | "over";

export interface GameStateSnapshot {
  phase: Phase;
  score: number;
  /** Подряд успешных отбоёв в текущем раунде (сброс при проигрыше). */
  hitStreak: number;
  paddleX: number;
  ballX: number;
  ballY: number;
  ballVy: number;
}

/** Тело PUT и ответ GET для `/api/game-saves/:slotId` (черновик контракта). */
export interface GameSaveDocument {
  schemaVersion: typeof SCHEMA_VERSION;
  /** Заглушка под будущий аккаунт. */
  playerId: string;
  /** Совпадает с `:slotId` в пути. */
  slotId: string;
  state: GameStateSnapshot;
}

function isPhase(x: unknown): x is Phase {
  return x === "ready" || x === "playing" || x === "over";
}

export function parseGameStateSnapshot(data: unknown): GameStateSnapshot | null {
  if (!data || typeof data !== "object") {
    return null;
  }
  const o = data as Record<string, unknown>;
  if (!isPhase(o.phase)) {
    return null;
  }
  const { score, paddleX, ballX, ballY, ballVy } = o;
  if (
    typeof score !== "number" ||
    typeof paddleX !== "number" ||
    typeof ballX !== "number" ||
    typeof ballY !== "number" ||
    typeof ballVy !== "number" ||
    !Number.isFinite(score) ||
    !Number.isFinite(paddleX) ||
    !Number.isFinite(ballX) ||
    !Number.isFinite(ballY) ||
    !Number.isFinite(ballVy)
  ) {
    return null;
  }
  const rawStreak = o.hitStreak;
  const hitStreak =
    typeof rawStreak === "number" &&
    Number.isFinite(rawStreak) &&
    rawStreak >= 0
      ? Math.floor(rawStreak)
      : 0;
  return { phase: o.phase, score, hitStreak, paddleX, ballX, ballY, ballVy };
}

export function parseGameSaveDocument(
  data: unknown,
  pathSlotId: string,
): GameSaveDocument | null {
  if (!data || typeof data !== "object") {
    return null;
  }
  const o = data as Record<string, unknown>;
  if (o.schemaVersion !== SCHEMA_VERSION) {
    return null;
  }
  if (typeof o.playerId !== "string" || o.playerId.length === 0) {
    return null;
  }
  if (typeof o.slotId !== "string" || o.slotId.length === 0) {
    return null;
  }
  if (o.slotId !== pathSlotId) {
    return null;
  }
  const state = parseGameStateSnapshot(o.state);
  if (!state) {
    return null;
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    playerId: o.playerId,
    slotId: o.slotId,
    state,
  };
}

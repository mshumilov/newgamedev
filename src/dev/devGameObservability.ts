import {
  PersistenceLoadError,
  type GamePersistence,
} from "../persistence/gamePersistence.js";
import type { GameStateSnapshot } from "../gameTypes.js";

const SCOPE = "game.persistence";

/** Режим хранения (для структурированных логов в dev). */
export type GamePersistenceMode = "local" | "remote";

export interface DevPersistenceEvent {
  scope: typeof SCOPE;
  op: "load" | "save" | "clear";
  mode: GamePersistenceMode;
  durationMs: number;
  hit?: boolean;
  ok?: boolean;
  error?: boolean;
  /** Для load — классификация из `PersistenceLoadError`. */
  loadErrorKind?: string;
  /** Для save — при `ok: false`. */
  saveErrorKind?: string;
}

function devLog(event: DevPersistenceEvent): void {
  console.debug(`[${SCOPE}]`, event);
}

function durationMsSince(t0: number): number {
  return Math.round((performance.now() - t0) * 100) / 100;
}

export interface WrapPersistenceDevOptions {
  mode: GamePersistenceMode;
}

/**
 * Обёртка персистентности: структурированные логи и длительность load/save/clear в dev (без прод-логов).
 */
export function wrapPersistenceWithDevTiming(
  persistence: GamePersistence,
  opts: WrapPersistenceDevOptions,
): GamePersistence {
  const { mode } = opts;

  return {
    async load() {
      const t0 = performance.now();
      try {
        const result = await persistence.load();
        devLog({
          scope: SCOPE,
          op: "load",
          mode,
          durationMs: durationMsSince(t0),
          hit: result !== null,
        });
        return result;
      } catch (err) {
        const loadErrorKind =
          err instanceof PersistenceLoadError ? err.kind : "unknown";
        devLog({
          scope: SCOPE,
          op: "load",
          mode,
          durationMs: durationMsSince(t0),
          error: true,
          loadErrorKind,
        });
        throw err;
      }
    },

    async save(snapshot: GameStateSnapshot) {
      const t0 = performance.now();
      const result = await persistence.save(snapshot);
      if (result.ok) {
        devLog({
          scope: SCOPE,
          op: "save",
          mode,
          durationMs: durationMsSince(t0),
          ok: true,
        });
      } else {
        devLog({
          scope: SCOPE,
          op: "save",
          mode,
          durationMs: durationMsSince(t0),
          ok: false,
          saveErrorKind: result.kind,
        });
      }
      return result;
    },

    async clear() {
      const t0 = performance.now();
      await persistence.clear();
      devLog({
        scope: SCOPE,
        op: "clear",
        mode,
        durationMs: durationMsSince(t0),
      });
    },
  };
}

const BUILD_SCOPE = "game.build";

/**
 * Стартовый контекст сборки (только dev): версия, git, ссылка на ритм релизов в репозитории.
 * См. `docs/marketing/release-cadence-ru.md`.
 */
export function logDevBuildContext(): void {
  console.debug(`[${BUILD_SCOPE}]`, {
    scope: BUILD_SCOPE,
    version: __GAME_BUILD_VERSION__,
    gitShort: __GAME_BUILD_GIT_SHORT__,
    cadenceDoc: "docs/marketing/release-cadence-ru.md",
  });
}

const FRAME_SAMPLE = 60;
const FRAME_SCOPE = "game.frame";

/**
 * Раз в ~секунду (при ~60 FPS) — средний dt кадра и оценка FPS. Только dev.
 */
export function createDevFrameLoopProbe(): () => void {
  let last = performance.now();
  let accDt = 0;
  let frames = 0;

  return () => {
    const now = performance.now();
    const dt = now - last;
    last = now;
    accDt += dt;
    frames += 1;
    if (frames < FRAME_SAMPLE) {
      return;
    }
    const avg = accDt / frames;
    const fps = 1000 / avg;
    console.debug(`[${FRAME_SCOPE}]`, {
      scope: FRAME_SCOPE,
      avgFrameMs: Math.round(avg * 100) / 100,
      fps: Math.round(fps * 10) / 10,
      lastFrameMs: Math.round(dt * 100) / 100,
    });
    accDt = 0;
    frames = 0;
  };
}

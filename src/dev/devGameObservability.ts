import type { GamePersistence } from "../persistence/gamePersistence.js";
import type { GameStateSnapshot } from "../gameTypes.js";

const PREFIX = "[game:dev]";

/**
 * Обёртка персистентности: время load/save/clear в dev (без прод-логов).
 */
export function wrapPersistenceWithDevTiming(
  persistence: GamePersistence,
): GamePersistence {
  return {
    async load() {
      const t0 = performance.now();
      try {
        const result = await persistence.load();
        console.debug(
          `${PREFIX} persistence load ${fmtMs(t0)} (hit=${result !== null})`,
        );
        return result;
      } catch (err) {
        console.debug(`${PREFIX} persistence load ${fmtMs(t0)} (error)`);
        throw err;
      }
    },

    async save(snapshot: GameStateSnapshot) {
      const t0 = performance.now();
      const result = await persistence.save(snapshot);
      console.debug(
        `${PREFIX} persistence save ${fmtMs(t0)} ok=${String(result.ok)}`,
      );
      return result;
    },

    async clear() {
      const t0 = performance.now();
      await persistence.clear();
      console.debug(`${PREFIX} persistence clear ${fmtMs(t0)}`);
    },
  };
}

function fmtMs(start: number): string {
  return `${(performance.now() - start).toFixed(2)}ms`;
}

const FRAME_SAMPLE = 60;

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
    console.debug(
      `${PREFIX} frame avg ${avg.toFixed(2)}ms (~${fps.toFixed(1)} fps), last ${dt.toFixed(2)}ms`,
    );
    accDt = 0;
    frames = 0;
  };
}

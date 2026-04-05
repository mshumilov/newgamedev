/**
 * Подписка на клавиатуру для игрового поля (после скрытия стартового меню).
 * Стартовое меню не использует эти слушатели: фокус и Space/Enter обрабатываются нативно на кнопках.
 */

export interface GameKeyboardOptions {
  /** Игровой ввод обрабатывается только когда меню скрыто и показана игровая область. */
  isGameSurfaceActive: () => boolean;
  /** Набор зажатых клавиш по `KeyboardEvent.code` (стрелки). */
  keys: Set<string>;
  onSpaceWhenReadyOrOver: () => void;
  getPhase: () => "ready" | "playing" | "over";
}

export function attachGameKeyboard(opts: GameKeyboardOptions): () => void {
  const onKeyDown = (e: KeyboardEvent): void => {
    if (!opts.isGameSurfaceActive()) {
      return;
    }
    opts.keys.add(e.code);
    if (e.code === "Space") {
      e.preventDefault();
      const phase = opts.getPhase();
      if (phase === "ready" || phase === "over") {
        opts.onSpaceWhenReadyOrOver();
      }
    }
  };

  const onKeyUp = (e: KeyboardEvent): void => {
    opts.keys.delete(e.code);
  };

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  return () => {
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
  };
}

import type { GameStateSnapshot, Phase } from "./gameTypes.js";
import { t } from "./i18n.js";
import { createGamePersistence } from "./persistence/createGamePersistence.js";

const W = 400;
const H = 320;
const PADDLE_W = 72;
const PADDLE_H = 10;
const PADDLE_Y = H - 28;
const BALL_R = 8;
const BALL_SPEED = 2.2;
const PADDLE_SPEED = 4.5;

/** Интервал между записью во время игры (кадры). */
const SAVE_EVERY_N_FRAMES = 20;

interface GameState {
  phase: Phase;
  score: number;
  paddleX: number;
  ballX: number;
  ballY: number;
  ballVy: number;
}

function initialState(): GameState {
  return {
    phase: "ready",
    score: 0,
    paddleX: W / 2 - PADDLE_W / 2,
    ballX: W / 2,
    ballY: 24,
    ballVy: BALL_SPEED,
  };
}

/**
 * Вертикальный срез: ввод → обновление состояния → отрисовка → конец раунда → рестарт.
 * Персистентность: `createGamePersistence()` (localStorage или remote stub по env).
 */
export function mountGame(container: HTMLElement): void {
  const persistence = createGamePersistence();

  if (!document.getElementById("game-start-menu-a11y")) {
    const a11yStyle = document.createElement("style");
    a11yStyle.id = "game-start-menu-a11y";
    a11yStyle.textContent = `
#start-menu button:focus-visible {
  outline: 2px solid #2563eb;
  outline-offset: 2px;
}
`;
    document.head.append(a11yStyle);
  }

  container.replaceChildren();
  const wrap = document.createElement("div");
  wrap.style.fontFamily = "system-ui, sans-serif";
  wrap.style.maxWidth = `${W}px`;

  const menu = document.createElement("section");
  menu.id = "start-menu";
  menu.setAttribute("aria-labelledby", "start-menu-title");
  menu.setAttribute("aria-describedby", "start-menu-hint");
  menu.setAttribute("aria-busy", "true");
  menu.style.padding = "16px 0";
  menu.style.display = "flex";
  menu.style.flexDirection = "column";
  menu.style.gap = "12px";

  const title = document.createElement("h1");
  title.id = "start-menu-title";
  title.textContent = t("gameTitle");
  title.style.margin = "0";
  title.style.fontSize = "1.25rem";
  title.style.fontWeight = "600";
  title.style.color = "#0f172a";

  const hint = document.createElement("p");
  hint.id = "start-menu-hint";
  hint.setAttribute("aria-live", "polite");
  hint.style.margin = "0";
  hint.style.fontSize = "14px";
  hint.style.color = "#64748b";
  hint.textContent = t("loadingSave");

  const btnRow = document.createElement("div");
  btnRow.style.display = "flex";
  btnRow.style.flexWrap = "wrap";
  btnRow.style.gap = "8px";

  const btnContinue = document.createElement("button");
  btnContinue.type = "button";
  btnContinue.textContent = t("continue");
  btnContinue.style.padding = "10px 16px";
  btnContinue.style.borderRadius = "8px";
  btnContinue.style.border = "1px solid #cbd5e1";
  btnContinue.style.background = "#f8fafc";
  btnContinue.style.cursor = "pointer";
  btnContinue.disabled = true;

  const btnNew = document.createElement("button");
  btnNew.type = "button";
  btnNew.textContent = t("newGame");
  btnNew.style.padding = "10px 16px";
  btnNew.style.borderRadius = "8px";
  btnNew.style.border = "1px solid #6366f1";
  btnNew.style.background = "#6366f1";
  btnNew.style.color = "#fff";
  btnNew.style.cursor = "pointer";
  btnNew.disabled = true;

  btnRow.append(btnContinue, btnNew);
  menu.append(title, hint, btnRow);

  const gameArea = document.createElement("div");
  gameArea.style.display = "none";

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  canvas.style.border = "1px solid #ccc";
  canvas.style.borderRadius = "8px";
  canvas.style.display = "block";
  canvas.style.background = "#0f172a";

  const hud = document.createElement("p");
  hud.style.margin = "8px 0 0";
  hud.style.fontSize = "14px";
  hud.style.color = "#334155";

  gameArea.append(canvas, hud);
  wrap.append(menu, gameArea);
  container.append(wrap);

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error(t("errCanvas2d"));
  }

  let state: GameState = initialState();
  let frameCount = 0;
  let loopStarted = false;
  let cachedSave: GameStateSnapshot | null = null;

  const setMenuForSaved = (saved: GameStateSnapshot | null): void => {
    cachedSave = saved;
    btnContinue.disabled = !saved;
    btnContinue.style.opacity = saved ? "1" : "0.45";
    btnContinue.style.cursor = saved ? "pointer" : "not-allowed";
    btnNew.disabled = false;
    if (!saved) {
      hint.textContent = t("noSaveHint");
    } else {
      hint.textContent = t("hasSaveHint");
    }
  };

  const finishMenuLoad = (): void => {
    menu.setAttribute("aria-busy", "false");
  };

  void persistence
    .load()
    .then((saved) => {
      setMenuForSaved(saved);
      finishMenuLoad();
    })
    .catch(() => {
      setMenuForSaved(null);
      hint.textContent = t("loadFailedHint");
      finishMenuLoad();
    });

  const persistNow = (): void => {
    void persistence.save(state);
  };

  const resetBall = (): void => {
    state.ballX = 20 + Math.random() * (W - 40);
    state.ballY = 24;
    state.ballVy = BALL_SPEED;
  };

  const syncHud = (): void => {
    if (state.phase === "ready") {
      hud.textContent = t("hudReady");
    } else if (state.phase === "playing") {
      hud.textContent = t("hudPlaying")(state.score);
    } else {
      hud.textContent = t("hudOver")(state.score);
    }
  };

  const draw = (): void => {
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.arc(state.ballX, state.ballY, BALL_R, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#a78bfa";
    ctx.fillRect(state.paddleX, PADDLE_Y, PADDLE_W, PADDLE_H);
  };

  const keys = new Set<string>();

  const tick = (): void => {
    if (state.phase === "playing") {
      frameCount += 1;
      if (frameCount % SAVE_EVERY_N_FRAMES === 0) {
        persistNow();
      }
    }

    if (state.phase !== "playing") {
      draw();
      requestAnimationFrame(tick);
      return;
    }

    if (keys.has("ArrowLeft")) {
      state.paddleX = Math.max(0, state.paddleX - PADDLE_SPEED);
    }
    if (keys.has("ArrowRight")) {
      state.paddleX = Math.min(W - PADDLE_W, state.paddleX + PADDLE_SPEED);
    }

    state.ballY += state.ballVy;

    const paddleTop = PADDLE_Y;
    const hitPaddle =
      state.ballY + BALL_R >= paddleTop &&
      state.ballY - BALL_R <= paddleTop + PADDLE_H &&
      state.ballX >= state.paddleX - BALL_R &&
      state.ballX <= state.paddleX + PADDLE_W + BALL_R;

    if (hitPaddle) {
      state.score += 1;
      resetBall();
      persistNow();
    } else if (state.ballY - BALL_R > H) {
      state.phase = "over";
      syncHud();
      persistNow();
    }

    draw();
    requestAnimationFrame(tick);
  };

  const startPlaying = (): void => {
    state.phase = "playing";
    state.score = 0;
    state.paddleX = W / 2 - PADDLE_W / 2;
    resetBall();
    syncHud();
    persistNow();
  };

  const applySnapshot = (snap: GameState): void => {
    state = { ...snap };
    syncHud();
    persistNow();
  };

  const beginSession = (snapshot: GameState): void => {
    menu.style.display = "none";
    gameArea.style.display = "block";
    applySnapshot(snapshot);
    if (!loopStarted) {
      loopStarted = true;
      requestAnimationFrame(tick);
    }
  };

  window.addEventListener("beforeunload", () => {
    if (loopStarted) {
      persistNow();
    }
  });

  btnContinue.addEventListener("click", () => {
    const snap = cachedSave;
    if (!snap) {
      return;
    }
    beginSession({
      phase: snap.phase,
      score: snap.score,
      paddleX: snap.paddleX,
      ballX: snap.ballX,
      ballY: snap.ballY,
      ballVy: snap.ballVy,
    });
  });

  btnNew.addEventListener("click", () => {
    if (cachedSave) {
      const ok = window.confirm(t("confirmReset"));
      if (!ok) {
        return;
      }
    }
    void persistence.clear().then(() => {
      cachedSave = null;
      setMenuForSaved(null);
      beginSession(initialState());
    });
  });

  window.addEventListener("keydown", (e) => {
    if (!loopStarted || gameArea.style.display === "none") {
      return;
    }
    keys.add(e.code);
    if (e.code === "Space") {
      e.preventDefault();
      if (state.phase === "ready" || state.phase === "over") {
        startPlaying();
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  });
}

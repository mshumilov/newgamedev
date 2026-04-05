import { mountProdBuildStampUi } from "./buildStamp.js";
import {
  createDevFrameLoopProbe,
  logDevBuildContext,
  logDevGameMount,
  logDevMenuAfterLoad,
  logDevPhaseChange,
  logDevSessionBegin,
} from "./dev/devGameObservability.js";
import type { Phase } from "./gameTypes.js";
import {
  PersistenceLoadError,
  type SaveErrorKind,
} from "./persistence/gamePersistence.js";
import { saveErrorHint, t } from "./i18n.js";
import { createGamePersistence } from "./persistence/createGamePersistence.js";
import { attachGameKeyboard } from "./gameKeyboard.js";
import {
  createStartMenu,
  syncStartMenuFromModel,
  type StartMenuElements,
} from "./startMenu/createStartMenu.js";
import {
  initialStartMenuModel,
  modelAfterLoadError,
  modelAfterSaveResolved,
  type StartMenuModel,
} from "./startMenu/startMenuModel.js";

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

/**
 * Правила очков (минимальный геймплейный зацеп, [NEWAAAAA-58]):
 * — **Действие:** успешный отбой мяча платформой → +1.
 * — **Время:** каждые `TIME_SCORE_EVERY_N_FRAMES` кадров в фазе `playing` → +1 (награда за удержание раунда).
 */
const TIME_SCORE_EVERY_N_FRAMES = 90;

/**
 * Бонус к очкам за серию отбоёв подряд (NEWAAAAA-65): при streak 2 → +1 к этому удару,
 * …, при 5+ подряд — не более +4 сверх базовой +1 за отбой.
 */
function paddleHitBonus(streakAfterHit: number): number {
  if (streakAfterHit < 2) {
    return 0;
  }
  return Math.min(streakAfterHit - 1, 4);
}

interface GameState {
  phase: Phase;
  score: number;
  hitStreak: number;
  paddleX: number;
  ballX: number;
  ballY: number;
  ballVy: number;
}

function initialState(): GameState {
  return {
    phase: "ready",
    score: 0,
    hitStreak: 0,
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
  logDevGameMount();
  const persistence = createGamePersistence();
  const devFrameTick = import.meta.env.DEV
    ? createDevFrameLoopProbe()
    : null;

  container.replaceChildren();
  const wrap = document.createElement("div");
  wrap.style.fontFamily = "system-ui, sans-serif";
  wrap.style.maxWidth = `${W}px`;

  const startMenuEl: StartMenuElements = createStartMenu();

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

  /** Единая точка сообщений о remote-сейве (без HTTP-кодов). */
  const saveStatus = document.createElement("p");
  saveStatus.setAttribute("aria-live", "polite");
  saveStatus.style.margin = "4px 0 0";
  saveStatus.style.fontSize = "13px";
  saveStatus.style.color = "#b45309";
  saveStatus.style.minHeight = "1.25em";

  gameArea.append(canvas, hud, saveStatus);
  wrap.append(startMenuEl.root, gameArea);
  container.append(wrap);

  if (import.meta.env.DEV) {
    logDevBuildContext();
  } else {
    mountProdBuildStampUi(container);
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error(t("errCanvas2d"));
  }

  let state: GameState = initialState();
  let frameCount = 0;
  let loopStarted = false;
  let menuModel: StartMenuModel = initialStartMenuModel();
  let lastSaveErrorKey: string | null = null;
  /** Очередь: не запускать параллельные `save`, иначе ответы могут прийти не по порядку. */
  let saveInFlight = false;
  let saveQueued = false;

  const applyMenuModel = (next: StartMenuModel): void => {
    menuModel = next;
    syncStartMenuFromModel(next, startMenuEl);
  };

  void persistence
    .load()
    .then((saved) => {
      logDevMenuAfterLoad({ hit: saved !== null });
      applyMenuModel(modelAfterSaveResolved(saved));
    })
    .catch((e: unknown) => {
      if (e instanceof PersistenceLoadError) {
        logDevMenuAfterLoad({ hit: false, loadErrorKind: e.kind });
        applyMenuModel(modelAfterLoadError(e.kind));
      } else {
        logDevMenuAfterLoad({ hit: false, loadErrorKind: "unknown" });
        applyMenuModel(modelAfterLoadError());
      }
    });

  const syncSaveStatus = (kind: SaveErrorKind | null): void => {
    if (kind === null) {
      lastSaveErrorKey = null;
      saveStatus.textContent = "";
      return;
    }
    const text = saveErrorHint(kind);
    if (lastSaveErrorKey === text) {
      return;
    }
    lastSaveErrorKey = text;
    saveStatus.textContent = text;
  };

  const persistNow = (): void => {
    if (saveInFlight) {
      saveQueued = true;
      return;
    }
    saveInFlight = true;
    void persistence.save(state).then((result) => {
      saveInFlight = false;
      if (saveQueued) {
        saveQueued = false;
        persistNow();
      }
      if (result.ok) {
        syncSaveStatus(null);
      } else {
        syncSaveStatus(result.kind);
      }
    });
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
      hud.textContent = t("hudPlaying")(state.score, state.hitStreak);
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

  /** Один кадр симуляции без планирования следующего rAF (для dev/E2E). */
  const simulationTick = (): void => {
    devFrameTick?.();
    if (state.phase === "playing") {
      frameCount += 1;
      if (frameCount % TIME_SCORE_EVERY_N_FRAMES === 0) {
        state.score += 1;
        syncHud();
      }
      if (frameCount % SAVE_EVERY_N_FRAMES === 0) {
        persistNow();
      }
    }

    if (state.phase !== "playing") {
      draw();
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
      state.hitStreak += 1;
      state.score += 1 + paddleHitBonus(state.hitStreak);
      syncHud();
      resetBall();
      persistNow();
    } else if (state.ballY - BALL_R > H) {
      const prev = state.phase;
      state.hitStreak = 0;
      state.phase = "over";
      logDevPhaseChange({ phase: "over", previous: prev });
      syncHud();
      persistNow();
    }

    draw();
  };

  const tick = (): void => {
    simulationTick();
    requestAnimationFrame(tick);
  };

  if (import.meta.env.DEV) {
    const w = window as unknown as {
      __testAdvanceSimulation?: (frames: number) => void;
    };
    w.__testAdvanceSimulation = (frames: number) => {
      for (let i = 0; i < frames; i++) {
        simulationTick();
      }
    };
  }

  const startPlaying = (): void => {
    const prev = state.phase;
    frameCount = 0;
    state.phase = "playing";
    logDevPhaseChange({ phase: "playing", previous: prev });
    state.score = 0;
    state.hitStreak = 0;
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

  const beginSession = (
    snapshot: GameState,
    source: "continue" | "new",
  ): void => {
    frameCount = 0;
    logDevSessionBegin({ source, phase: snapshot.phase });
    startMenuEl.root.style.display = "none";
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

  window.addEventListener("online", () => {
    if (loopStarted) {
      persistNow();
    }
  });

  attachGameKeyboard({
    keys,
    isGameSurfaceActive: () =>
      loopStarted && gameArea.style.display !== "none",
    getPhase: () => state.phase,
    onSpaceWhenReadyOrOver: () => {
      startPlaying();
    },
  });

  startMenuEl.btnContinue.addEventListener("click", () => {
    const snap = menuModel.cachedSave;
    if (!snap) {
      return;
    }
    beginSession(
      {
        phase: snap.phase,
        score: snap.score,
        hitStreak: snap.hitStreak,
        paddleX: snap.paddleX,
        ballX: snap.ballX,
        ballY: snap.ballY,
        ballVy: snap.ballVy,
      },
      "continue",
    );
  });

  startMenuEl.btnNew.addEventListener("click", () => {
    if (menuModel.cachedSave) {
      const ok = window.confirm(t("confirmReset"));
      if (!ok) {
        return;
      }
    }
    void persistence.clear().then(() => {
      applyMenuModel(modelAfterSaveResolved(null));
      beginSession(initialState(), "new");
    });
  });
}

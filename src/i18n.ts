import type { SaveErrorKind } from "./persistence/gamePersistence.js";

/**
 * Локализация UI игры. Сейчас активна только `ru`; структура ключей
 * позволяет позже добавить другие локали без разброса строк по коду.
 */
export type LocaleId = "ru";

export const defaultLocale: LocaleId = "ru";

const strings = {
  ru: {
    gameTitle: "Прототип",
    loadingSave: "Загрузка сохранения…",
    continue: "Продолжить",
    newGame: "Новая игра",
    noSaveHint: "Сохранений нет — начните новую игру.",
    hasSaveHint:
      "Есть сохранение — можно продолжить или начать заново (с подтверждением сброса).",
    loadFailedHint:
      "Не удалось загрузить сохранение — начните новую игру.",
    hudReady: "Пробел — старт. Стрелки ← → — платформа.",
    hudPlaying: (score: number, hitStreak: number) =>
      hitStreak >= 2
        ? `Очки: ${score} · Серия: ${hitStreak}`
        : `Очки: ${score}`,
    hudOver: (score: number) =>
      `Конец раунда: ${score} очков. Пробел — заново.`,
    confirmReset:
      "Сбросить сохранённый прогресс и начать новую игру?",
    errCanvas2d: "Не удалось получить контекст 2D для canvas",
    errAppMissing: "Элемент #app не найден",
  },
} as const;

const saveErrorByKind: Record<SaveErrorKind, string> = {
  network:
    "Связь с сервером нестабильна. Сохранение повторится при следующей записи.",
  auth: "Сессия сохранения устарела. Обновите страницу.",
  unavailable:
    "Сервер временно недоступен. Сохранение повторится автоматически.",
  offline:
    "Нет сети. Игра продолжается; сохранение на сервер возобновится при появлении связи.",
  unknown: "Не удалось сохранить на сервер. Повторим попытку позже.",
};

/**
 * Ошибки загрузки remote-сейва — тот же лексикон, что и `saveErrorByKind`
 * (сверка с микрокопирайтом загрузок/ошибок, [NEWAAAAA-42]).
 */
const loadErrorByKind: Record<SaveErrorKind, string> = {
  network:
    "Не удалось загрузить сохранение: нестабильная связь с сервером. Начните новую игру.",
  auth:
    "Сессия сохранения устарела. Обновите страницу или начните новую игру.",
  unavailable:
    "Сервер временно недоступен. Повторите позже или начните новую игру.",
  offline:
    "Нет сети. Проверьте подключение и обновите страницу.",
  unknown:
    "Не удалось загрузить сохранение — начните новую игру.",
};

/** Сообщения об ошибках remote-сейва без сырых кодов HTTP. */
export function saveErrorHint(kind: SaveErrorKind): string {
  return saveErrorByKind[kind];
}

/** Сообщения об ошибке загрузки (меню) в том же тоне, что и `saveErrorHint`. */
export function loadErrorHint(kind: SaveErrorKind): string {
  return loadErrorByKind[kind];
}

export function t<K extends keyof (typeof strings)["ru"]>(
  key: K,
): (typeof strings)["ru"][K] {
  return strings[defaultLocale][key];
}

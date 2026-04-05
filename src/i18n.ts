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
    hudPlaying: (score: number) => `Очки: ${score}`,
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

/** Сообщения об ошибках remote-сейва без сырых кодов HTTP. */
export function saveErrorHint(kind: SaveErrorKind): string {
  return saveErrorByKind[kind];
}

export function t<K extends keyof (typeof strings)["ru"]>(
  key: K,
): (typeof strings)["ru"][K] {
  return strings[defaultLocale][key];
}

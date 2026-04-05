/**
 * Точки расширения, если понадобится усложнить меню без переписывания игры.
 *
 * Базовая a11y-разметка (регион, `aria-busy`, подсказка `aria-live`, `:focus-visible`,
 * связь кнопок с подсказкой через `aria-describedby`) живёт в `createStartMenu`.
 *
 * Слой стартового меню намеренно оставляет нативный порядок фокуса (Tab) и активацию
 * кнопок (Space / Enter) без перехвата `keydown` на `window` для экрана меню.
 *
 * Дополнительно при необходимости: `aria-modal` и Escape (если появится оверлей),
 * roving tabindex / `role="menu"` для длинных списков действий.
 *
 * Игровой ввод (стрелки, Space в фазах ready/over на canvas) изолирован в `attachGameKeyboard`.
 */

export const START_MENU_A11Y_EXTENSION_ANCHOR = "#start-menu";

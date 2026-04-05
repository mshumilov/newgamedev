/**
 * Точки расширения под фокус и ARIA для последующей интеграции (см. тикет NEWAAAAA-35).
 *
 * Слой стартового меню (`createStartMenu`) намеренно оставляет нативный порядок фокуса (Tab)
 * и активацию кнопок (Space / Enter) без перехвата `keydown` на `window` для экрана меню.
 *
 * Где подключать улучшения:
 * - **Корневой регион:** элемент `#start-menu` — сюда можно добавить `role`, `aria-modal`,
 *   обработку Escape (закрытие/«назад»), объявления `aria-live` при смене состояния загрузки.
 * - **Список действий:** контейнер кнопок — для паттерна roving tabindex / `role="menu"` /
 *   `aria-activedescendant` без изменения игрового цикла.
 * - **Кнопки:** `btnContinue`, `btnNew` — при смене модели доступности можно синхронизировать
 *   `aria-disabled` / описания от состояния сохранения, не трогая логику `StartMenuModel`.
 * - **Подсказка:** `#start-menu-hint` уже с `aria-live="polite"` — расширяем тексты и связь
 *   с кнопками через `aria-describedby` при необходимости.
 *
 * Игровой ввод (стрелки, Space в фазах ready/over на canvas) изолирован в `attachGameKeyboard`.
 */

export const START_MENU_A11Y_EXTENSION_ANCHOR = "#start-menu";

import { loadErrorHint, t } from "../i18n.js";
import type { StartMenuModel } from "./startMenuModel.js";

export interface StartMenuElements {
  root: HTMLElement;
  hint: HTMLElement;
  btnContinue: HTMLButtonElement;
  btnNew: HTMLButtonElement;
}

function injectFocusVisibleStyleOnce(): void {
  if (document.getElementById("game-start-menu-a11y")) {
    return;
  }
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

/**
 * Разметка и стили стартового меню. Обновление по модели — `syncStartMenuFromModel`.
 */
export function createStartMenu(): StartMenuElements {
  injectFocusVisibleStyleOnce();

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
  btnContinue.setAttribute("aria-describedby", "start-menu-hint");
  btnContinue.style.padding = "10px 16px";
  btnContinue.style.borderRadius = "8px";
  btnContinue.style.border = "1px solid #cbd5e1";
  btnContinue.style.background = "#f8fafc";
  btnContinue.style.cursor = "pointer";
  btnContinue.disabled = true;

  const btnNew = document.createElement("button");
  btnNew.type = "button";
  btnNew.textContent = t("newGame");
  btnNew.setAttribute("aria-describedby", "start-menu-hint");
  btnNew.style.padding = "10px 16px";
  btnNew.style.borderRadius = "8px";
  btnNew.style.border = "1px solid #6366f1";
  btnNew.style.background = "#6366f1";
  btnNew.style.color = "#fff";
  btnNew.style.cursor = "pointer";
  btnNew.disabled = true;

  btnRow.append(btnContinue, btnNew);
  menu.append(title, hint, btnRow);

  return { root: menu, hint, btnContinue, btnNew };
}

/** Синхронизирует DOM с моделью: подписи, disabled, aria-busy. */
export function syncStartMenuFromModel(
  m: StartMenuModel,
  el: StartMenuElements,
): void {
  if (m.loadPhase === "loading") {
    el.root.setAttribute("aria-busy", "true");
    el.hint.textContent = t("loadingSave");
    el.btnContinue.disabled = true;
    el.btnNew.disabled = true;
    return;
  }

  el.root.setAttribute("aria-busy", "false");

  const hasSave = m.cachedSave !== null;

  if (m.loadPhase === "load_failed") {
    el.hint.textContent =
      m.loadErrorKind !== undefined
        ? loadErrorHint(m.loadErrorKind)
        : t("loadFailedHint");
    el.btnContinue.disabled = true;
    el.btnContinue.style.opacity = "0.45";
    el.btnContinue.style.cursor = "not-allowed";
    el.btnNew.disabled = false;
    el.btnNew.style.cursor = "pointer";
    return;
  }

  el.btnContinue.disabled = !hasSave;
  el.btnContinue.style.opacity = hasSave ? "1" : "0.45";
  el.btnContinue.style.cursor = hasSave ? "pointer" : "not-allowed";
  el.btnNew.disabled = false;
  el.btnNew.style.cursor = "pointer";
  el.hint.textContent = hasSave ? t("hasSaveHint") : t("noSaveHint");
}

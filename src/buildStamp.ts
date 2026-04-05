/**
 * Билд-стамп для поддержки и корреляции с релизным ритмом.
 * Согласование маркетинга/инженерии: `docs/marketing/release-cadence-ru.md`;
 * чеклист релиза и smoke: `docs/engineering/release-checklist-ru.md`.
 */

const BUILD_SCOPE = "game.build";

export type BuildStampUiMode = "footer" | "console" | "off";

function parseBuildStampParam(search: string): string | null {
  try {
    return new URLSearchParams(search).get("buildStamp");
  } catch {
    return null;
  }
}

/** Режим отображения: по умолчанию в prod — строка под игрой; `?buildStamp=console` — только консоль; `off` — скрыть. */
export function resolveBuildStampUiMode(search: string): BuildStampUiMode {
  const raw = parseBuildStampParam(search);
  if (raw === "console") {
    return "console";
  }
  if (raw === "off") {
    return "off";
  }
  return "footer";
}

export function formatBuildStampLine(): string {
  const version = __GAME_BUILD_VERSION__;
  const git = __GAME_BUILD_GIT_SHORT__;
  return `Сборка: v${version} · ${git}`;
}

/** Однократный вывод в консоль (prod: при `buildStamp=console` или для дублирования при необходимости). */
export function logBuildStampToConsole(): void {
  const line = formatBuildStampLine();
  if (import.meta.env.DEV) {
    console.debug(`[${BUILD_SCOPE}]`, line);
  } else {
    console.info(`[${BUILD_SCOPE}]`, line);
  }
}

/**
 * Prod: ненавязчивая подпись под игрой или только консоль по `?buildStamp=console`.
 * Dev: не дублируем UI — информация уже в `logDevBuildContext`.
 */
export function mountProdBuildStampUi(
  container: HTMLElement,
  search: string = typeof location !== "undefined" ? location.search : "",
): void {
  if (!import.meta.env.PROD) {
    return;
  }
  const mode = resolveBuildStampUiMode(search);
  if (mode === "console") {
    logBuildStampToConsole();
    return;
  }
  if (mode === "off") {
    return;
  }
  const el = document.createElement("p");
  el.setAttribute("data-build-stamp", "true");
  el.style.margin = "10px 0 0";
  el.style.fontSize = "11px";
  el.style.color = "#94a3b8";
  el.style.lineHeight = "1.3";
  el.textContent = formatBuildStampLine();
  container.append(el);
}

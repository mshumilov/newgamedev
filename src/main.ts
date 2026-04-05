import { logDevAppBootstrap } from "./dev/devGameObservability.js";
import { t } from "./i18n.js";
import { mountGame } from "./game.js";

logDevAppBootstrap();

const root = document.querySelector("#app");
if (!(root instanceof HTMLElement)) {
  throw new Error(t("errAppMissing"));
}

mountGame(root);

import { t } from "./i18n.js";
import { mountGame } from "./game.js";

const root = document.querySelector("#app");
if (!(root instanceof HTMLElement)) {
  throw new Error(t("errAppMissing"));
}

mountGame(root);

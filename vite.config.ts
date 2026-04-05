import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { saveStubPlugin } from "./saveStubPlugin.js";

const pkg = JSON.parse(
  readFileSync(fileURLToPath(new URL("./package.json", import.meta.url)), "utf-8"),
) as { version: string };

function gitShort(): string {
  try {
    return execSync("git rev-parse --short HEAD", { encoding: "utf8" }).trim();
  } catch {
    return "unknown";
  }
}

const viteGitShort = process.env.VITE_GIT_SHORT ?? gitShort();

export default defineConfig({
  root: ".",
  plugins: [saveStubPlugin()],
  /** Не подставлять `import.meta.env.VITE_*` через `define` — иначе Vite может перестать корректно резолвить `import.meta.env.DEV`/`PROD` в прод-сборке. */
  define: {
    __GAME_BUILD_VERSION__: JSON.stringify(pkg.version),
    __GAME_BUILD_GIT_SHORT__: JSON.stringify(viteGitShort),
  },
  build: {
    outDir: "dist",
    sourcemap: true,
  },
});

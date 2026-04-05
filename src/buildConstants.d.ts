/** Инжект из `vite.config.ts` (не через `import.meta.env`, чтобы не ломать `DEV`/`PROD` в Vite). */
declare const __GAME_BUILD_VERSION__: string;
declare const __GAME_BUILD_GIT_SHORT__: string;

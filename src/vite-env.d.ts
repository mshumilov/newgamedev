/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_GAME_SAVE_MODE?: string;
  readonly VITE_GAME_SAVE_API_BASE?: string;
  readonly VITE_GAME_SAVE_PLAYER_ID?: string;
  readonly VITE_GAME_SAVE_SLOT_ID?: string;
  readonly VITE_GAME_SAVE_TOKEN_STORAGE_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

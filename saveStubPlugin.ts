/// <reference types="node" />
import type { Plugin } from "vite";
import { createSaveStubApiMiddleware } from "./src/server/saveStubApi.js";

/**
 * Vite: монтирует dev stub API сейвов (см. `src/server/saveStubApi.ts`, ADR-0001).
 */
export function saveStubPlugin(): Plugin {
  return {
    name: "save-stub-api",
    configureServer(server) {
      server.middlewares.use(createSaveStubApiMiddleware());
    },
  };
}

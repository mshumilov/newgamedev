/// <reference types="node" />
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";
import { getGameSaveBackend } from "./gameSaveDb.js";
import {
  parseGameSaveDocument,
  type GameSaveDocument,
} from "./src/gameTypes.js";

function backend() {
  return getGameSaveBackend();
}

function sendJson(
  res: ServerResponse,
  status: number,
  body: unknown,
): void {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => {
      chunks.push(chunk);
    });
    req.on("end", () => {
      resolve(Buffer.concat(chunks).toString("utf8"));
    });
    req.on("error", reject);
  });
}

function parseBearer(req: IncomingMessage): string | null {
  const raw = req.headers.authorization;
  if (!raw?.startsWith("Bearer ")) {
    return null;
  }
  const t = raw.slice("Bearer ".length).trim();
  return t.length > 0 ? t : null;
}

/**
 * Dev API: `POST /api/auth/dev-session` выдаёт Bearer для `playerId`;
 * `GET|PUT|DELETE /api/game-saves/:slotId` требуют `Authorization: Bearer <token>`,
 * `playerId` в query больше не используется (игрок из сессии).
 */
export function saveStubPlugin(): Plugin {
  return {
    name: "save-stub-api",
    configureServer(server) {
      backend();
      server.middlewares.use(
        async (req, res, next): Promise<void> => {
          const url = req.url;
          if (!url) {
            next();
            return;
          }
          const parsed = new URL(url, "http://local");
          if (parsed.pathname === "/health") {
            if (req.method !== "GET") {
              sendJson(res, 405, { error: "method not allowed" });
              return;
            }
            sendJson(res, 200, {
              status: "ok",
              service: "game-saves-dev-stub",
            });
            return;
          }

          if (!url.startsWith("/api/")) {
            next();
            return;
          }

          const path = parsed.pathname;

          if (path === "/api/auth/dev-session") {
            if (req.method !== "POST") {
              sendJson(res, 405, { error: "method not allowed" });
              return;
            }
            let bodyText: string;
            try {
              bodyText = await readBody(req);
            } catch {
              sendJson(res, 400, { error: "could not read body" });
              return;
            }
            let json: unknown;
            try {
              json = bodyText.length ? JSON.parse(bodyText) : null;
            } catch {
              sendJson(res, 400, { error: "invalid JSON body" });
              return;
            }
            if (!json || typeof json !== "object") {
              sendJson(res, 400, { error: "expected JSON object" });
              return;
            }
            const playerId = (json as Record<string, unknown>).playerId;
            if (typeof playerId !== "string" || playerId.length === 0) {
              sendJson(res, 400, { error: "playerId must be a non-empty string" });
              return;
            }
            const token = backend().devSession.createToken(playerId);
            sendJson(res, 200, { token, playerId });
            return;
          }

          if (!path.startsWith("/api/game-saves/")) {
            next();
            return;
          }

          const parts = path.split("/").filter(Boolean);
          if (parts.length !== 3 || parts[0] !== "api" || parts[1] !== "game-saves") {
            next();
            return;
          }

          const slotId = decodeURIComponent(parts[2]!);
          const token = parseBearer(req);
          if (!token) {
            sendJson(res, 401, {
              error: "missing Authorization: Bearer <token> (use POST /api/auth/dev-session)",
            });
            return;
          }
          const playerId = backend().devSession.resolvePlayerId(token);
          if (!playerId) {
            sendJson(res, 401, { error: "invalid or expired session token" });
            return;
          }

          const store = backend().storage;

          if (req.method === "GET") {
            const raw = store.getRaw(playerId, slotId);
            if (!raw) {
              sendJson(res, 404, { error: "save not found" });
              return;
            }
            try {
              const doc = JSON.parse(raw) as unknown;
              const ok = parseGameSaveDocument(doc, slotId);
              if (!ok) {
                sendJson(res, 500, { error: "stored save failed validation" });
                return;
              }
              sendJson(res, 200, ok);
            } catch {
              sendJson(res, 500, { error: "stored save is not valid JSON" });
            }
            return;
          }

          if (req.method === "DELETE") {
            store.deleteRaw(playerId, slotId);
            res.statusCode = 204;
            res.end();
            return;
          }

          if (req.method === "PUT") {
            let bodyText: string;
            try {
              bodyText = await readBody(req);
            } catch {
              sendJson(res, 400, { error: "could not read body" });
              return;
            }
            let json: unknown;
            try {
              json = bodyText.length ? JSON.parse(bodyText) : null;
            } catch {
              sendJson(res, 400, { error: "invalid JSON body" });
              return;
            }
            const doc = parseGameSaveDocument(json, slotId);
            if (!doc) {
              sendJson(res, 400, {
                error:
                  "invalid save document (schemaVersion, playerId, slotId match path, state)",
              });
              return;
            }
            if (doc.playerId !== playerId) {
              sendJson(res, 403, {
                error: "document playerId does not match authenticated session",
              });
              return;
            }
            const payload: GameSaveDocument = doc;
            store.putRaw(doc.playerId, doc.slotId, JSON.stringify(payload));
            sendJson(res, 200, payload);
            return;
          }

          sendJson(res, 405, { error: "method not allowed" });
        },
      );
    },
  };
}

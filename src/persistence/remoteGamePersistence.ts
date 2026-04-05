import {
  SCHEMA_VERSION,
  type GameStateSnapshot,
  parseGameSaveDocument,
  parseGameStateSnapshot,
} from "../gameTypes.js";
import type { GamePersistence } from "./gamePersistence.js";

export interface RemotePersistenceOptions {
  baseUrl: string;
  playerId: string;
  slotId: string;
  /** Ключ в `localStorage` для dev Bearer (по умолчанию зависит от playerId). */
  tokenStorageKey?: string;
}

function normalizeBase(baseUrl: string): string {
  return baseUrl.replace(/\/$/, "");
}

export function createRemoteGamePersistence(
  opts: RemotePersistenceOptions,
): GamePersistence {
  const { baseUrl, playerId, slotId } = opts;
  const base = normalizeBase(baseUrl);
  const saveUrl = `${base}/game-saves/${encodeURIComponent(slotId)}`;
  const sessionUrl = `${base}/auth/dev-session`;
  const storageKey =
    opts.tokenStorageKey ?? `game-prototype-dev-token:${playerId}`;

  let tokenMemo: string | null =
    typeof localStorage !== "undefined"
      ? localStorage.getItem(storageKey)
      : null;

  async function ensureToken(): Promise<string | null> {
    if (tokenMemo) {
      return tokenMemo;
    }
    const stored =
      typeof localStorage !== "undefined"
        ? localStorage.getItem(storageKey)
        : null;
    if (stored) {
      tokenMemo = stored;
      return stored;
    }
    const res = await fetch(sessionUrl, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ playerId }),
    });
    if (!res.ok) {
      return null;
    }
    const json: unknown = await res.json();
    if (!json || typeof json !== "object") {
      return null;
    }
    const token = (json as Record<string, unknown>).token;
    if (typeof token !== "string" || token.length === 0) {
      return null;
    }
    tokenMemo = token;
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(storageKey, token);
    }
    return token;
  }

  function authHeader(token: string): HeadersInit {
    return {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    };
  }

  return {
    async load(): Promise<GameStateSnapshot | null> {
      const token = await ensureToken();
      if (!token) {
        return null;
      }
      const res = await fetch(saveUrl, {
        method: "GET",
        headers: authHeader(token),
      });
      if (res.status === 404) {
        return null;
      }
      if (!res.ok) {
        return null;
      }
      const json: unknown = await res.json();
      const doc = parseGameSaveDocument(json, slotId);
      return doc?.state ?? null;
    },
    async save(snapshot: GameStateSnapshot): Promise<void> {
      const token = await ensureToken();
      if (!token) {
        return;
      }
      const body = {
        schemaVersion: SCHEMA_VERSION,
        playerId,
        slotId,
        state: snapshot,
      };
      const res = await fetch(saveUrl, {
        method: "PUT",
        headers: {
          ...authHeader(token),
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        return;
      }
      const json: unknown = await res.json();
      const doc = parseGameSaveDocument(json, slotId);
      if (!doc || !parseGameStateSnapshot(doc.state)) {
        return;
      }
    },
    async clear(): Promise<void> {
      const token = await ensureToken();
      if (!token) {
        return;
      }
      await fetch(saveUrl, {
        method: "DELETE",
        headers: authHeader(token),
      });
    },
  };
}

import {
  SCHEMA_VERSION,
  type GameStateSnapshot,
  parseGameSaveDocument,
  parseGameStateSnapshot,
} from "../gameTypes.js";
import {
  PersistenceLoadError,
  type GamePersistence,
  type SaveErrorKind,
  type SaveResult,
} from "./gamePersistence.js";

export interface RemotePersistenceOptions {
  baseUrl: string;
  playerId: string;
  slotId: string;
  /** Ключ в `localStorage` для dev Bearer (по умолчанию зависит от playerId). */
  tokenStorageKey?: string;
}

const MAX_ATTEMPTS = 4;
const BASE_DELAY_MS = 100;

function normalizeBase(baseUrl: string): string {
  return baseUrl.replace(/\/$/, "");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isBrowserOffline(): boolean {
  return (
    typeof navigator !== "undefined" && navigator.onLine === false
  );
}

/** Сетевые сбои и типичные «перегружен/временно недоступен» — повторяем. */
function isTransientHttpStatus(status: number): boolean {
  return status === 408 || status === 429 || (status >= 500 && status <= 504);
}

function classifyFinalStatus(status: number): SaveErrorKind {
  if (status === 401 || status === 403) {
    return "auth";
  }
  if (status >= 500 && status <= 599) {
    return "unavailable";
  }
  return "unknown";
}

/**
 * Повтор fetch при transient ошибках (сеть, 5xx, 408, 429).
 * Не повторяет при 4xx кроме перечисленных transient.
 */
async function fetchWithRetry(
  url: string,
  init: RequestInit,
): Promise<Response> {
  let last: Response | undefined;
  let lastErr: unknown;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    try {
      const res = await fetch(url, init);
      last = res;
      if (res.ok) {
        return res;
      }
      if (!isTransientHttpStatus(res.status)) {
        return res;
      }
    } catch (e) {
      lastErr = e;
    }
    if (attempt < MAX_ATTEMPTS - 1) {
      await sleep(BASE_DELAY_MS * 2 ** attempt);
    }
  }
  if (last) {
    return last;
  }
  throw lastErr ?? new Error("fetch failed");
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

  function clearStoredToken(): void {
    tokenMemo = null;
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem(storageKey);
    }
  }

  async function fetchSessionToken(): Promise<SaveResult & { token?: string }> {
    let res: Response;
    try {
      res = await fetchWithRetry(sessionUrl, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ playerId }),
      });
    } catch {
      return { ok: false, kind: "network" };
    }
    if (!res.ok) {
      const kind = classifyFinalStatus(res.status);
      return { ok: false, kind };
    }
    try {
      const json: unknown = await res.json();
      if (!json || typeof json !== "object") {
        return { ok: false, kind: "unknown" };
      }
      const token = (json as Record<string, unknown>).token;
      if (typeof token !== "string" || token.length === 0) {
        return { ok: false, kind: "unknown" };
      }
      tokenMemo = token;
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(storageKey, token);
      }
      return { ok: true, token };
    } catch {
      return { ok: false, kind: "unknown" };
    }
  }

  /**
   * Возвращает Bearer или результат ошибки (сеть/сессия).
   */
  async function ensureToken(): Promise<
    | { ok: true; token: string }
    | { ok: false; kind: SaveErrorKind }
  > {
    if (tokenMemo) {
      return { ok: true, token: tokenMemo };
    }
    const stored =
      typeof localStorage !== "undefined"
        ? localStorage.getItem(storageKey)
        : null;
    if (stored) {
      tokenMemo = stored;
      return { ok: true, token: stored };
    }
    const got = await fetchSessionToken();
    if (!got.ok) {
      return { ok: false, kind: got.kind };
    }
    if (!got.token) {
      return { ok: false, kind: "unknown" };
    }
    return { ok: true, token: got.token };
  }

  function authHeader(token: string): HeadersInit {
    return {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    };
  }

  async function getWithAuth(
    token: string,
    allowRetryOn401: boolean,
  ): Promise<Response> {
    let res = await fetchWithRetry(saveUrl, {
      method: "GET",
      headers: authHeader(token),
    });
    if (res.status === 401 && allowRetryOn401) {
      clearStoredToken();
      const again = await ensureToken();
      if (!again.ok) {
        return res;
      }
      res = await fetchWithRetry(saveUrl, {
        method: "GET",
        headers: authHeader(again.token),
      });
    }
    return res;
  }

  async function putWithAuth(
    token: string,
    body: string,
    allowRetryOn401: boolean,
  ): Promise<Response> {
    let res = await fetchWithRetry(saveUrl, {
      method: "PUT",
      headers: {
        ...authHeader(token),
        "Content-Type": "application/json",
      },
      body,
    });
    if (res.status === 401 && allowRetryOn401) {
      clearStoredToken();
      const again = await ensureToken();
      if (!again.ok) {
        return res;
      }
      res = await fetchWithRetry(saveUrl, {
        method: "PUT",
        headers: {
          ...authHeader(again.token),
          "Content-Type": "application/json",
        },
        body,
      });
    }
    return res;
  }

  return {
    async load(): Promise<GameStateSnapshot | null> {
      const tokenRes = await ensureToken();
      if (!tokenRes.ok) {
        throw new PersistenceLoadError(
          "Не удалось получить сессию сохранения",
          tokenRes.kind,
        );
      }
      let res: Response;
      try {
        res = await getWithAuth(tokenRes.token, true);
      } catch {
        throw new PersistenceLoadError(
          "Сеть недоступна при загрузке сохранения",
          "network",
        );
      }
      if (res.status === 404) {
        return null;
      }
      if (!res.ok) {
        throw new PersistenceLoadError(
          "Не удалось загрузить сохранение",
          classifyFinalStatus(res.status),
        );
      }
      const json: unknown = await res.json();
      const doc = parseGameSaveDocument(json, slotId);
      return doc?.state ?? null;
    },

    async save(snapshot: GameStateSnapshot): Promise<SaveResult> {
      if (isBrowserOffline()) {
        return { ok: false, kind: "offline" };
      }

      const tokenRes = await ensureToken();
      if (!tokenRes.ok) {
        return { ok: false, kind: tokenRes.kind };
      }

      const body = JSON.stringify({
        schemaVersion: SCHEMA_VERSION,
        playerId,
        slotId,
        state: snapshot,
      });

      let res: Response;
      try {
        res = await putWithAuth(tokenRes.token, body, true);
      } catch {
        return { ok: false, kind: "network" };
      }

      if (!res.ok) {
        return { ok: false, kind: classifyFinalStatus(res.status) };
      }

      let json: unknown;
      try {
        json = await res.json();
      } catch {
        return { ok: false, kind: "unknown" };
      }
      const doc = parseGameSaveDocument(json, slotId);
      if (!doc || !parseGameStateSnapshot(doc.state)) {
        return { ok: false, kind: "unknown" };
      }
      return { ok: true };
    },

    async clear(): Promise<void> {
      const tokenRes = await ensureToken();
      if (!tokenRes.ok) {
        return;
      }
      try {
        await fetchWithRetry(saveUrl, {
          method: "DELETE",
          headers: authHeader(tokenRes.token),
        });
      } catch {
        /* best-effort */
      }
    },
  };
}

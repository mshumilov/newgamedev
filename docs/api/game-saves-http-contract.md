# Минимальный HTTP-контракт API сейвов (dev stub и целевой вынос)

Источник правды по маршрутам в репозитории: [`saveStubPlugin.ts`](../../saveStubPlugin.ts). Целевой деплой — отдельный процесс с теми же путями под префиксом клиента (`VITE_GAME_SAVE_API_BASE`), см. [ADR-0001](../adr/0001-extract-game-save-api.md).

## Health (liveness)

| Метод | Путь | Ответ |
|--------|------|--------|
| `GET` | `/health` | `200`, JSON: `{ "status": "ok", "service": "game-saves-dev-stub" }` |

Без обращения к БД — пригодно для Docker `HEALTHCHECK` и балансировщиков. В отдельном сервисе имя `service` может отличаться.

## Сессия (dev)

| Метод | Путь | Тело | Успех |
|--------|------|------|--------|
| `POST` | `/api/auth/dev-session` | `{ "playerId": string }` | `200` `{ "token": string, "playerId": string }` |

Ошибки: `400` при невалидном JSON или `playerId`; `405` если не POST.

**Прод:** этот маршрут — dev-only; в ADR зафиксирована замена на поток входа игрока.

## Сейв по слоту

Базовый шаблон: `/api/game-saves/:slotId` (`slotId` — сегмент пути, URL-encoded при необходимости).

Заголовок для всех методов ниже: `Authorization: Bearer <token>` (токен из `dev-session`).

| Метод | Успех | Ошибки |
|--------|--------|--------|
| `GET` | `200` — тело `GameSaveDocument` | `401` нет/невалидный токен; `404` нет сейва; `500` битые данные в хранилище |
| `PUT` | `200` — сохранённый документ | `400` невалидный JSON или документ; `401`; `403` `playerId` в теле ≠ сессии; `405` |
| `DELETE` | `204` | `401`; `405` |

Формат `GameSaveDocument`: `schemaVersion`, `playerId`, `slotId`, `state` — валидация как в [`src/gameTypes.ts`](../../src/gameTypes.ts).

## Клиент (Vite, build-time)

| Переменная | Назначение |
|------------|------------|
| `VITE_GAME_SAVE_MODE` | `remote` — HTTP; иначе localStorage |
| `VITE_GAME_SAVE_API_BASE` | База для путей (по умолчанию `/api`); в проде — полный URL API сейвов |
| `VITE_GAME_SAVE_PLAYER_ID`, `VITE_GAME_SAVE_SLOT_ID`, `VITE_GAME_SAVE_TOKEN_STORAGE_KEY` | Удобство dev/тестов |

## Сервер (целевой отдельный процесс, не Vite)

См. таблицу в [ADR-0001](../adr/0001-extract-game-save-api.md): `DATABASE_URL`, `PORT`, CORS, секреты сессий. Префикс `VITE_*` на сервере не используется.

---

## Ручной чеклист remote (без отдельного хостинга API)

Выполнить локально с `VITE_GAME_SAVE_MODE=remote` (как в Playwright для порта `5174`):

1. Поднять dev-сервер с remote-режимом.
2. `curl -sS http://localhost:<port>/health` — ожидается JSON с `"status":"ok"`.
3. Получить токен: `curl -sS -X POST http://localhost:<port>/api/auth/dev-session -H 'Content-Type: application/json' -d '{"playerId":"manual-test"}'`.
4. Вызвать `GET`/`PUT`/`DELETE` `/api/game-saves/<slot>` с заголовком `Authorization: Bearer <token>` по сценарию игры или минимальному JSON сейва.

Автоматическая проверка `GET /health` в CI: см. `tests/e2e/persistence-critical-path.spec.ts` (проект remote на `5174`).

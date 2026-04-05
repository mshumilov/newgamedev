# Минимальный HTTP-контракт API сейвов (dev stub и целевой вынос)

Источник правды по маршрутам и телам ответов: [`src/server/saveStubApi.ts`](../../src/server/saveStubApi.ts) (в dev подключён через [`saveStubPlugin.ts`](../../saveStubPlugin.ts)). Целевой деплой — отдельный процесс с теми же путями под префиксом клиента (`VITE_GAME_SAVE_API_BASE`), см. [ADR-0001](../adr/0001-extract-game-save-api.md).

## Формат ошибок

Все ответы с телом JSON об ошибке используют объект **`{ "error": string }`**. Текст `error` для dev stub зафиксирован в коде плагина — при смене формулировок обновляйте этот документ и тесты.

## Health (liveness)

| Метод | Путь | Ответ |
|--------|------|--------|
| `GET` | `/health` | `200`, JSON: `{ "status": "ok", "service": "game-saves-dev-stub" }` |
| не `GET` | `/health` | `405`, JSON: `{ "error": "method not allowed" }` |

Без обращения к БД — пригодно для Docker `HEALTHCHECK` и балансировщиков. В отдельном сервисе имя `service` может отличаться.

## Сессия (dev)

| Метод | Путь | Тело | Успех |
|--------|------|------|--------|
| `POST` | `/api/auth/dev-session` | `{ "playerId": string }` | `200` `{ "token": string, "playerId": string }` |

Ошибки (тело `{ "error": string }`):

| Код | Условие | `error` |
|-----|---------|---------|
| `400` | не удалось прочитать тело | `could not read body` |
| `400` | невалидный JSON | `invalid JSON body` |
| `400` | JSON не объект | `expected JSON object` |
| `400` | `playerId` пустой или не строка | `playerId must be a non-empty string` |
| `405` | не POST | `method not allowed` |

**Прод:** этот маршрут — dev-only; в ADR зафиксирована замена на поток входа игрока.

## Сейв по слоту

Базовый шаблон: `/api/game-saves/:slotId` (`slotId` — сегмент пути, URL-encoded при необходимости).

Заголовок для всех методов ниже: `Authorization: Bearer <token>` (токен из `dev-session`).

| Метод | Успех | Ошибки |
|--------|--------|--------|
| `GET` | `200` — тело `GameSaveDocument` | см. таблицу ниже |
| `PUT` | `200` — сохранённый документ | см. таблицу ниже |
| `DELETE` | `204` без тела | см. таблицу ниже |
| иное | — | `405` `{ "error": "method not allowed" }` |

Детализация ошибок по коду:

| Код | Условие | `error` |
|-----|---------|---------|
| `401` | нет заголовка `Authorization: Bearer …` | `missing Authorization: Bearer <token> (use POST /api/auth/dev-session)` |
| `401` | токен не разрешился в `playerId` | `invalid or expired session token` |
| `404` | GET: нет строки в хранилище | `save not found` |
| `500` | GET: JSON в БД не парсится | `stored save is not valid JSON` |
| `500` | GET: JSON не проходит `parseGameSaveDocument` | `stored save failed validation` |
| `400` | PUT: не удалось прочитать тело | `could not read body` |
| `400` | PUT: невалидный JSON | `invalid JSON body` |
| `400` | PUT: документ не проходит парсер | `invalid save document (schemaVersion, playerId, slotId match path, state)` |
| `403` | PUT: `playerId` в теле ≠ сессии | `document playerId does not match authenticated session` |

Формат **`GameSaveDocument`**: обязательно `schemaVersion === 2` (константа `SCHEMA_VERSION` в [`src/gameTypes.ts`](../../src/gameTypes.ts)), `playerId`, `slotId` (совпадает с `:slotId` в пути), `state` — валидация как в `parseGameSaveDocument` / `parseGameStateSnapshot`.

## Клиент (Vite, build-time)

| Переменная | Назначение |
|------------|------------|
| `VITE_GAME_SAVE_MODE` | `remote` — HTTP; иначе localStorage |
| `VITE_GAME_SAVE_API_BASE` | База для путей (по умолчанию `/api`); в проде — полный URL API сейвов |
| `VITE_GAME_SAVE_PLAYER_ID`, `VITE_GAME_SAVE_SLOT_ID`, `VITE_GAME_SAVE_TOKEN_STORAGE_KEY` | Удобство dev/тестов |

## Сервер (целевой отдельный процесс, не Vite)

См. таблицу в [ADR-0001](../adr/0001-extract-game-save-api.md): `DATABASE_URL`, `PORT`, CORS, секреты сессий. Префикс `VITE_*` на сервере не используется.

## Персистентность и миграции (текущий dev, SQLite)

Таблицы и ключи соответствуют SQL-миграциям в [`db/migrations/`](../../db/migrations/):

| Таблица | Назначение | Ключ / поля |
|---------|------------|-------------|
| `game_saves` | JSON сейва | PK `(player_id, slot_id)`; `payload_json`, `updated_at` |
| `dev_api_sessions` | opaque токен dev-сессии | PK `token`; `player_id`, `created_at` |

Маппинг на PostgreSQL для прод/стейджа — в [ADR-0001](../adr/0001-extract-game-save-api.md) (типы и политика времени).

---

## Ручной чеклист remote (без отдельного хостинга API)

Выполнить локально с `VITE_GAME_SAVE_MODE=remote` (как в Playwright для порта `5174`):

1. Поднять dev-сервер с remote-режимом.
2. `curl -sS http://localhost:<port>/health` — ожидается JSON с `"status":"ok"`.
3. Получить токен: `curl -sS -X POST http://localhost:<port>/api/auth/dev-session -H 'Content-Type: application/json' -d '{"playerId":"manual-test"}'`.
4. Вызвать `GET`/`PUT`/`DELETE` `/api/game-saves/<slot>` с заголовком `Authorization: Bearer <token>` по сценарию игры или минимальному JSON сейва.

Автоматическая проверка `GET /health` в CI: см. `tests/e2e/persistence-critical-path.spec.ts` (проект remote на `5174`).

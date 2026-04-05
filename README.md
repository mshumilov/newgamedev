# Прототип браузерной игры

Каркас клиентской браузерной игры: Vite, TypeScript, ESLint, CI на GitHub Actions. **Пользовательский интерфейс демо (кнопки, подсказки, диалоги) — на русском** в соответствии с политикой компании.

## Быстрый старт

```bash
npm ci
npm run dev
```

Сборка и проверки: `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run build`. В CI на PR/push в `main` те же шаги плюс e2e (см. [.github/workflows/ci.yml](./.github/workflows/ci.yml)).

Демо игрового цикла: после `npm run dev` — экран **Продолжить / Новая игра**, затем пробел для старта/рестарта, стрелки ← → двигают платформу.

**Сейвы:** по умолчанию — `localStorage` через `createGamePersistence()` (`src/persistence/`). Для серверных сейвов в dev задайте `VITE_GAME_SAVE_MODE=remote`: клиент сначала вызывает `POST /api/auth/dev-session` с телом `{ "playerId": "<id>" }`, получает `{ token, playerId }`, кладёт токен в `localStorage` (ключ по умолчанию `game-prototype-dev-token:<playerId>`, можно задать `VITE_GAME_SAVE_TOKEN_STORAGE_KEY`). Далее `GET|PUT|DELETE /api/game-saves/:slotId` только с заголовком `Authorization: Bearer <token>`; `playerId` в query не используется, идентичность берётся из сессии. Тело PUT — JSON `GameSaveDocument` (`schemaVersion`, `playerId`, `slotId`, `state`), см. `src/gameTypes.ts`. Опционально: `VITE_GAME_SAVE_API_BASE` (по умолчанию `/api`), `VITE_GAME_SAVE_PLAYER_ID`, `VITE_GAME_SAVE_SLOT_ID`. В том же dev-процессе доступен `GET /health` (liveness, без БД). Полный контракт и ручной чеклист: [docs/api/game-saves-http-contract.md](./docs/api/game-saves-http-contract.md).

**БД сейвов (dev):** SQLite через встроенный `node:sqlite`, файл по умолчанию `.data/game-saves.sqlite` (каталог создаётся автоматически, в git не коммитится). Другой путь: переменная окружения `GAME_SAVES_DB_PATH`. SQL-миграции лежат в `db/migrations/`; применяются при старте `npm run dev` и отдельно командой `npm run db:migrate`. Схема таблицы `game_saves` — переносимый SQL с прицелом на Postgres в проде.

**Дальше по продукту:** вынести API в отдельный процесс/хостинг, подключить Postgres, аутентификацию игрока и мульти-устройство, согласовать версионирование схемы и миграции данных сейвов. Черновик целевой архитектуры и env: [ADR-0001: вынос HTTP API сейвов](./docs/adr/0001-extract-game-save-api.md).

Соглашения по веткам и PR — в [CONTRIBUTING.md](./CONTRIBUTING.md). Учёт багов и обратной связи — [docs/quality-and-feedback.md](./docs/quality-and-feedback.md). **Язык и шаблоны тикетов в Paperclip** — [docs/paperclip-task-language-ru.md](./docs/paperclip-task-language-ru.md).

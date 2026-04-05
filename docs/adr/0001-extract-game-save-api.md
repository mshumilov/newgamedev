# ADR-0001: Вынос HTTP API сейвов из контура Vite (dev) в отдельный сервис

## Статус

Принято (архитектурный черновик для последующей реализации).

## Контекст

- Обработчики HTTP (`POST /api/auth/dev-session`, `GET|PUT|DELETE /api/game-saves/:slotId`) смонтированы как middleware Vite-плагина [`saveStubPlugin.ts`](../../saveStubPlugin.ts): тот же процесс, что и dev-сервер фронтенда.
- Персистентность и «сессии» dev — в SQLite через [`gameSaveDb.ts`](../../gameSaveDb.ts): таблицы `game_saves` и `dev_api_sessions` ([`db/migrations/`](../../db/migrations/)), путь к файлу задаётся `GAME_SAVES_DB_PATH` или по умолчанию `.data/game-saves.sqlite`.
- Клиент в режиме remote использует только **build-time** переменные `VITE_GAME_SAVE_*` ([`createGamePersistence.ts`](../../src/persistence/createGamePersistence.ts), [`vite-env.d.ts`](../../src/vite-env.d.ts)): базовый URL API, идентификаторы слота/игрока, ключ хранилища токена.

Для продукта нужны изолированный деплой API, явные контракты и управляемая БД, без смешения с артефактами статики и Vite.

## Решение: целевой вариант деплоя

**Базовый реалистичный вариант:** отдельный **stateless HTTP-сервис** (Node 20+) в **одном контейнере** (OCI-образ), за **обратным прокси с TLS** (Caddy, nginx, или managed ingress у облака). Оркестрация: **Fly.io**, **Railway**, **Google Cloud Run** или **AWS ECS Fargate** — один сервис `game-saves-api`, горизонтальное масштабирование за счёт реплик; состояние только во внешней БД.

**База данных:** управляемый **PostgreSQL** (Neon, Supabase, RDS, Cloud SQL). SQLite остаётся для локальной разработки; прод и стейдж используют `DATABASE_URL`.

**Маршрутизация:** тот же префикс путей, что и сейчас (`/api/...`), чтобы минимизировать изменения клиента: достаточно выставить `VITE_GAME_SAVE_API_BASE` на origin сервиса сейвов (в прод-сборке — полный URL, например `https://saves.example.com/api` или корень с `/api` на прокси — см. соглашение ниже).

**Сеть:** браузерный клиент обращается к API с другого origin → на сервисе обязательны **CORS** (`Access-Control-Allow-Origin` для домена игры, credentials при необходимости) и **HTTPS**.

## Переменные окружения: dev сейчас → прод/стейдж

### Клиентская сборка (Vite, без секретов в бандле)

| Сейчас | Назначение | В прод/стейдж |
|--------|------------|----------------|
| `VITE_GAME_SAVE_MODE` | `remote` / иначе local | То же; для прод-сборки обычно `remote`. |
| `VITE_GAME_SAVE_API_BASE` | База URL API (по умолчанию `/api` — same-origin в dev) | Полный URL API сейвов, например `https://saves.prod.example.com` или `https://game.example.com` если API за тем же доменом под `/api`. |
| `VITE_GAME_SAVE_PLAYER_ID`, `VITE_GAME_SAVE_SLOT_ID`, `VITE_GAME_SAVE_TOKEN_STORAGE_KEY` | Удобство dev/тестов | По необходимости; в проде идентичность не должна опираться только на build-time `PLAYER_ID`. |

Отличие от текущего dev: в dev `VITE_GAME_SAVE_API_BASE=/api` уводит запросы в Vite; в проде значение указывает на **отдельный хост** (или path на общем ingress), явно заданный в pipeline сборки.

### Сервер сейвов (новый процесс, не Vite)

| Сейчас (только dev, рядом с Vite) | Прод/стейдж |
|-----------------------------------|-------------|
| `GAME_SAVES_DB_PATH` — путь к файлу SQLite | **`DATABASE_URL`** — строка подключения PostgreSQL. |
| (неявно) каталог `process.cwd()/.data` | Настраиваемый volume только если остаётся файловый слой; для БД — нет. |
| — | **`PORT`** (или `LISTEN_ADDR`) — порт HTTP-сервера в контейнере. |
| — | **`ALLOWED_ORIGINS`** / **`CORS_ORIGIN`** — список origin веб-клиента игры. |
| Таблица `dev_api_sessions` без TTL | Политика сессий: **JWT** с `exp`, секрет **`SESSION_SECRET`** / **`JWT_SECRET`**, либо внешний IdP; очистка/ротация токенов. |

Имена `VITE_*` на сервере не используются — это только клиент. Сервер не должен читать секреты из префикса `VITE_`.

## Миграция с текущего dev-пути

1. **Контракт HTTP:** сохранить пути и форматы тел/ответов из [`saveStubPlugin.ts`](../../saveStubPlugin.ts), чтобы существующий клиент продолжил работать после смены только `VITE_GAME_SAVE_API_BASE` и включения CORS. Коды и тексты ошибок (`{ "error": string }`) — в [`docs/api/game-saves-http-contract.md`](../api/game-saves-http-contract.md); менять их только осознанно (контракт для клиентов и тестов).
2. **Данные:** для локальных девелоперов SQLite остаётся. Для общего стейджа/прода — миграции SQL под Postgres; перенос содержимого из SQLite при необходимости — отдельная процедура one-off, не часть горячего пути.
3. **Аутентификация:** `POST /api/auth/dev-session` — явно **dev-only**; в проде замещается потоком входа игрока (например OAuth2/OIDC, magic link, или выдача JWT после валидации аккаунта). До внедрения IdP возможен ограниченный staging с тем же контрактом и усиленными секретами — зафиксировать как временный режим.

### Соответствие схемы: SQLite (сейчас) → Postgres (цель)

Миграции в [`db/migrations/`](../../db/migrations/) задают минимальную модель; в Postgres ожидается тот же смысл полей:

| Таблица (SQLite) | Смысл | Postgres (ориентир типов) |
|------------------|--------|---------------------------|
| `game_saves` | сейв игрока по слоту | `player_id TEXT`, `slot_id TEXT`, `payload_json TEXT`/`JSONB`, `updated_at TIMESTAMPTZ`, PK `(player_id, slot_id)` |
| `dev_api_sessions` | dev-only сессии | `token TEXT` PK, `player_id TEXT`, `created_at TIMESTAMPTZ`; в проде таблица может не использоваться (замена на JWT/сессии IdP) |

Имена колонок можно оставить snake_case для единообразия с текущим SQL и будущими миграциями под обе СУБД.

## Риски (минимальный набор)

| Риск | Суть | Митигация |
|------|------|-----------|
| **Сессии** | Dev-токены без срока жизни и без привязки к устройству | Ввести TTL, refresh или короткоживущие JWT; не хранить долгоживущие секреты в `localStorage` без осознанной модели угроз. |
| **Миграции БД** | Расхождение схем SQLite vs Postgres при росте фич | Единый набор миграций с целевой СУБД в CI; smoke-тест миграций на пустой и на снимке данных. |
| **CORS и куки** | Ошибочная конфигурация заблокирует клиент | E2E против реального стейдж-URL; явный список origin, без `*` при credentials. |
| **Версионирование сейвов** | `schemaVersion` в документе игры уже есть — сервер пока доверяет клиенту | Политика совместимости и миграции payload на сервере при смене major-версии схемы. |

## Следующие шаги IC (вне объёма только документации)

1. ~~Вынести разбор маршрутов и вызовы `getGameSaveBackend()` из Vite middleware в отдельную точку входа~~ — сделано: [`src/server/saveStubApi.ts`](../../src/server/saveStubApi.ts), плагин [`saveStubPlugin.ts`](../../saveStubPlugin.ts) только монтирует middleware. Следующий подшаг: отдельный процесс `node server/saves.ts`, импортирующий тот же модуль (или общий пакет), чтобы dev мог ходить прокси на локальный API.
2. Добавить адаптер хранилища под Postgres (тот же интерфейс `GameSaveStorage` / расширение под транзакции), сохранить SQLite для локального режима.
3. **Dockerfile** + **healthcheck** (`GET /health` без БД или с лёгкой проверкой пула).
4. Пайплайн деплоя стейджа; секреты через менеджер секретов окружения, не в репозитории.
5. Заменить или обернуть `dev_api_sessions` продакшен-моделью сессий; задокументировать breaking changes для клиента.
6. Обновить README и примеры `.env.example` под два контура: локальный (SQLite + Vite) и удалённый API.

## Связанные тикеты и код

- Родительский контекст: серверные сейвы и dev stub в рамках бэклога продукта.
- Минимальный зафиксированный контракт HTTP (маршруты, health, ручной чеклист): [`docs/api/game-saves-http-contract.md`](../api/game-saves-http-contract.md).
- Код: [`src/server/saveStubApi.ts`](../../src/server/saveStubApi.ts), [`saveStubPlugin.ts`](../../saveStubPlugin.ts), [`gameSaveDb.ts`](../../gameSaveDb.ts), клиент [`src/persistence/createGamePersistence.ts`](../../src/persistence/createGamePersistence.ts).

# Вклад в проект

## Ветки

- `main` — стабильная линия; прямые пуши по возможности не использовать.
- Фичи: `feat/<кратко>` или `issue/<номер>-<кратко>`.
- Исправления: `fix/<кратко>`.

## Pull request

1. Один PR — одна смысловая задача.
2. В описании: контекст, что сделано, как проверить (`npm run lint`, `npm run build`, ручной сценарий в браузере).
3. CI (lint, typecheck, build) должен быть зелёным.
4. Ревью перед мержем в `main`.

## Локальные команды

```bash
npm ci
npm run lint
npm run typecheck
npm run build
npm run dev
```

## Баги и фидбек

Процесс учёта багов, статусов и связи с задачами Paperclip описан в [docs/quality-and-feedback.md](./docs/quality-and-feedback.md).

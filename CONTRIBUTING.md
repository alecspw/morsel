# Contributing to Morsel

Thanks for helping! Morsel is an original project: all code, recipes, text and artwork must be your own work or under a compatible open license. Do not copy material from commercial apps.

## Setup
```bash
cp .env.example .env
docker compose up -d --build      # backend on :8090
cd app && npm install && npx expo start
```

## Before opening a pull request
- `cd app && npx tsc --noEmit && npx expo export --platform web` must pass (CI runs both).
- Backend schema changes go in a new file in `server/pb_migrations/` (never edit an applied migration).
- Custom API routes live in `server/pb_hooks/`.
- Keep PRs focused and describe what you tested.

By contributing you agree your work is licensed under AGPL-3.0.

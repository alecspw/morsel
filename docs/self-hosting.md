# Self-hosting Morsel

Morsel's backend is a single [PocketBase](https://pocketbase.io) (v0.40.6) container with SQLite storage.

## 1. Run it
```bash
git clone https://github.com/alecspw/morsel.git morsel && cd morsel
cp .env.example .env
docker compose up -d --build
```
The API is now on `http://localhost:8090`; admin UI on `http://localhost:8090/_/`.

## 2. Create the admin
```bash
docker compose exec pocketbase pocketbase superuser upsert you@example.com 'a-long-password' --dir=/pb_data
```

## 3. Point the app at it
In the app's login screen, set the server URL (for a phone use your machine's LAN address or public domain, not `localhost`).

## HTTPS and a domain
Put a reverse proxy in front of port 8090. Example Caddyfile:
```
morsel.example.com {
  reverse_proxy localhost:8090
}
```
Mobile OSes expect HTTPS for non-local servers.

## AI meal estimates (optional)
Set `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL` in `.env` (any OpenAI-compatible API; image input needs a vision model), then `docker compose up -d`. For fully local AI, uncomment the `ollama` service in `docker-compose.yml` and use `AI_BASE_URL=http://ollama:11434/v1`.

## Closing signup
Once your accounts exist, stop strangers from registering: set `MORSEL_DISABLE_SIGNUP=true` in `.env` and run `docker compose up -d`. `GET /api/morsel/health` then reports `"signup": false` and public user creation returns 403.
To add a user afterwards, open `http://localhost:8090/_/`, go to the `users` collection, click **New record**, and enter email and password (superusers are exempt from the block).

## Backups
All data is in the `pb_data` volume. Back it up with:
```bash
docker compose stop pocketbase
docker run --rm -v morsel_pb_data:/d -v "$PWD":/b alpine tar czf /b/morsel-backup.tgz -C /d .
docker compose start pocketbase
```
(Volume name is `<project-dir>_pb_data`.) PocketBase's admin UI also offers scheduled backups.

## Updating
`git pull && docker compose up -d --build`. New migrations apply automatically on start.

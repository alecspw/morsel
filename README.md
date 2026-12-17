<p align="center"><img src="assets/logo.svg" width="120" alt="Morsel logo"></p>

<h1 align="center">Morsel</h1>
<p align="center"><b>Your nutrition, fasting and progress tracker. Open source. Self-hosted. Every feature free.</b></p>

<p align="center">
  <a href="LICENSE"><img alt="License: AGPL-3.0" src="https://img.shields.io/badge/license-AGPL--3.0-1F2A44"></a>
  <img alt="Platforms" src="https://img.shields.io/badge/platforms-iOS%20%7C%20Android%20%7C%20Web-FF6B4A">
  <img alt="PocketBase" src="https://img.shields.io/badge/backend-PocketBase-1F2A44">
  <img alt="Expo" src="https://img.shields.io/badge/app-Expo-FF6B4A">
</p>

## Features

**Food diary** - log meals by search, barcode scan, recipe or quick entry; per-meal and daily calorie and macro totals.

**Barcode and food database** - lookups backed by Open Food Facts, plus your own custom foods.

**AI meal estimates** - describe a meal or snap a photo; bring your own OpenAI-compatible or local model.

**Recipes** - a starter library of original recipes, your own recipes with automatic per-serving nutrition, favorites.

**Intermittent fasting** - fasting timer with common plans (16:8, 18:6, 20:4, custom) and history.

**Progress** - weight trend, goal tracking, body measurements, body fat, activity and exercise log.

**Insights and planning** - AI coaching summary over a date range (stats shown even without AI), saved meals, a weekly meal plan from recipes, step/activity tracking, sugar, fiber, saturated fat and salt per entry.

**Water tracking** - daily goal and quick-add.

**Grocery list** - build a shopping list straight from recipes.

**Personal targets** - calorie and macro goals calculated from your profile and pace; metric or imperial units.

## Screenshots

<p align="center">
  <img src="docs/screenshots/02-diary.png" width="200" alt="diary">
  <img src="docs/screenshots/03-fasting.png" width="200" alt="fasting">
  <img src="docs/screenshots/04-recipes.png" width="200" alt="recipes">
  <img src="docs/screenshots/07-add-food.png" width="200" alt="add food">
  <img src="docs/screenshots/05-progress.png" width="200" alt="progress">
  <img src="docs/screenshots/05-progress-dark.png" width="200" alt="progress dark">
  <img src="docs/screenshots/10-nutrients.png" width="200" alt="nutrients">
  <img src="docs/screenshots/11-planner.png" width="200" alt="meal planner">
</p>

## Quick start

```bash
git clone https://github.com/alecspw/morsel.git morsel && cd morsel
cp .env.example .env
docker compose up -d --build                 # backend on http://localhost:8090
docker compose exec pocketbase pocketbase superuser upsert you@example.com 'a-long-password' --dir=/pb_data

cd app && npm i && npx expo start            # run the app
```
On the app's login screen, enter your server URL (e.g. `http://192.168.1.10:8090` from a phone), then register.

Full guide: [docs/self-hosting.md](docs/self-hosting.md). Design overview: [docs/architecture.md](docs/architecture.md).

## Configuration

| Variable | Default | Description |
|---|---|---|
| `AI_BASE_URL` | empty | OpenAI-compatible base URL, e.g. `https://api.openai.com/v1` or `http://ollama:11434/v1`. Empty disables AI. |
| `AI_API_KEY` | empty | API key (optional for local models). |
| `AI_MODEL` | empty | Model name; use a vision-capable model for photos. |
| `MORSEL_DISABLE_SIGNUP` | `false` | Set `true` to block public signup; only an admin can create users. |

## Privacy

No trackers, no ads, no analytics, no accounts on anyone else's server. Your data lives in your own PocketBase instance. The only outbound calls are ones you enable: Open Food Facts barcode lookups and your configured AI endpoint.

## Roadmap

- Wearable and health-platform sync
- Offline-first logging with background sync
- Meal planner
- Micronutrient tracking
- Import/export (CSV)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[AGPL-3.0](LICENSE). Food data from [Open Food Facts](https://world.openfoodfacts.org) is under the ODbL.

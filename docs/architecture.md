# Architecture

```
Expo app (iOS / Android / Web)  --HTTPS-->  PocketBase (Docker)
   React Native + TypeScript                 - auth, collections, file storage (SQLite)
                                             - pb_migrations/  schema + seed recipes
                                             - pb_hooks/       custom routes
                                                    |-> Open Food Facts (barcode lookup)
                                                    |-> OpenAI-compatible API (AI estimates)
```

## Data model
Every personal collection (`meals`, `meal_plan`, `activity`, `diary_entries`, `weights`, `body_measurements`, `water_logs`, `fasts`, `exercises`, `grocery_items`, `favorites`) has a required `user` relation, and API rules restrict all access to `user = @request.auth.id`.
`foods` and `recipes` have an optional `owner`: empty means public/shared (read-only for everyone), set means private to that user.
Diary entries store a snapshot of the nutrition values, so editing a food later never rewrites history.

## Custom routes (`server/pb_hooks/morsel.pb.js`)
| Route | Auth | Purpose |
|---|---|---|
| `GET /api/morsel/health` | no | `{ok, ai, signup}` |
| `GET /api/morsel/off/{barcode}` | yes | local barcode lookup, falling back to Open Food Facts, cached as a public food |
| `POST /api/morsel/ai/estimate` | yes | text/photo meal estimate; 503 `ai_not_configured`, 502 on upstream failure |

| `POST /api/morsel/ai/insights` | yes | body `{from, to}` (YYYY-MM-DD, max 31 days) returns `{stats, summary, tips, ai}`; stats are always computed, `summary`/`tips` need AI (`ai:false` and empty otherwise); 400 `invalid_range`/`range_too_long`, 502 on upstream failure |

New collections: `meals` (saved meal templates, JSON items), `meal_plan` (date, meal, recipe, servings, done), `activity` (one row per user and date, unique index). Users gained `step_goal`, `language`, `meal_reminders`; diary entries gained `sugar`, `fiber`, `satfat`, `salt`. A `users` create hook enforces `MORSEL_DISABLE_SIGNUP`. Shared hook helpers (AI call, env checks) live in `server/pb_hooks/lib.js`.

## Server layout
`server/Dockerfile` pins the PocketBase version; migrations and hooks are baked into the image; data lives in the `/pb_data` volume.

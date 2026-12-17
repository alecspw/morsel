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
Every personal collection (`diary_entries`, `weights`, `body_measurements`, `water_logs`, `fasts`, `exercises`, `grocery_items`, `favorites`) has a required `user` relation, and API rules restrict all access to `user = @request.auth.id`.
`foods` and `recipes` have an optional `owner`: empty means public/shared (read-only for everyone), set means private to that user.
Diary entries store a snapshot of the nutrition values, so editing a food later never rewrites history.

## Custom routes (`server/pb_hooks/morsel.pb.js`)
| Route | Auth | Purpose |
|---|---|---|
| `GET /api/morsel/health` | no | `{ok, ai}` |
| `GET /api/morsel/off/{barcode}` | yes | local barcode lookup, falling back to Open Food Facts, cached as a public food |
| `POST /api/morsel/ai/estimate` | yes | text/photo meal estimate; 503 `ai_not_configured`, 502 on upstream failure |

## Server layout
`server/Dockerfile` pins the PocketBase version; migrations and hooks are baked into the image; data lives in the `/pb_data` volume.

# Eurosummer

Personal itinerary PWA for Italy & Greece, June 2026.

## Local dev

```bash
cp .env.example .env
# edit APP_PASSWORD, SESSION_SECRET, GOOGLE_PLACES_KEY
npm install
npm run gen:icons        # one-time, generates PWA icons
npm run seed -- --csv "data/Italy - Rome.csv" --city Rome --year 2026
npm run dev              # vite on :5173, hono on :3000
```

Open http://localhost:5173.

## Adding more cities later

Drop a CSV into `data/` named `Anything - <City>.csv` (city parsed from after the dash) and either:

- Run `npm run seed -- --csv data/<file>.csv --city <City>` locally for dev
- Commit the CSV and `fly deploy` — auto-import on boot inserts new rows only (idempotent on `(date, name)`)

## Deploy to Fly

One-time:

```bash
fly launch --no-deploy --copy-config
fly volumes create eurosummer_data --region fra --size 1
fly secrets set \
  APP_PASSWORD='your-password' \
  SESSION_SECRET="$(openssl rand -hex 32)" \
  GOOGLE_PLACES_KEY='...'
fly deploy
```

Subsequent deploys: just `fly deploy`.

## Environment

| Var | Purpose |
| --- | --- |
| `APP_PASSWORD` | Login password (timing-safe compare) |
| `SESSION_SECRET` | HMAC key for session cookie (≥16 chars) |
| `GOOGLE_PLACES_KEY` | Google Places API key (Places API New); used for both geocoding and photos |
| `DATABASE_PATH` | SQLite path (default `./data/app.db`, `/data/app.db` in prod) |
| `CSV_DIR` | Where boot scans for CSVs (default `./data`, `/app/data` in prod) |
| `TRIP_YEAR` | Year used to parse "Thu 11 Jun" labels (default 2026) |
| `PORT` | HTTP port (default 3000 dev, 8080 prod) |

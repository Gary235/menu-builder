# Menu Builder (Carta Digital)

Menu-in-minutes for restaurants: hosted mobile menu, QR code, printable PDF, bulk price updates and one-tap "agotado". UI is in Spanish (es-AR), prices in ARS. See [PLAN.md](PLAN.md) for the roadmap.

## Quick start
Requires Node 20+ (tested on Node 24).

```bash
npm install
npm run seed        # creates data/menu.db with the demo restaurant
npm run dev         # http://localhost:3000
```

Production:
```bash
npm run build
PORT=3000 npm start
```
(Behind plain HTTP, e.g. local `npm start`, set `INSECURE_COOKIES=1` so the session cookie is not marked Secure.)

Demo login: `demo@menu.test` / `demo1234`. Public demo menu: `/m/don-esteban`.

## Key URLs
| URL | What |
|---|---|
| `/signup` | Create account: name, template, colors, starter menu -> live in ~1 minute |
| `/dashboard` | Menu editor, stock toggles |
| `/dashboard/prices` | Bulk price update with preview |
| `/dashboard/design` | Logo, colors, font, template, slug, contact |
| `/dashboard/share` | QR + PDF downloads |
| `/m/<slug>` | Public menu |
| `/m/<slug>/qr?format=png\|svg&size=1024&download=1` | QR code |
| `/m/<slug>/pdf?download=1` | A4 print-ready PDF |

## Configuration (`.env`, see `.env.example`)
- `SESSION_SECRET` - required in production
- `APP_URL` - public base URL encoded in QR codes (otherwise derived from request host)
- `DATA_DIR` - SQLite file and uploads (default `./data`; use a persistent volume)

## Project layout
```
app/            routes (editor, public menu, qr, pdf, upload) + server actions (actions.ts)
components/     client widgets (stock toggle, bulk form, photo upload, forms) + MenuView (public renderer)
lib/            db (schema auto-created), auth, pricing, pdf, templates, starters, create
scripts/seed.ts demo data
tests/          pricing unit tests (npm test)
```

## Scripts
`npm run dev | build | start | seed | test | typecheck`

## Notes
- Schema is created automatically on first run (no migrations yet).
- Public page loads fonts from Google Fonts; PDF uses built-in PDF fonts (Times/Helvetica/Courier) mapped from the chosen font.
- Uploads: JPG/PNG/WebP up to 3 MB, stored in `DATA_DIR/uploads`.

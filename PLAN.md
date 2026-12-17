# Menu Builder - Plan

Product: a menu-in-minutes SaaS for restaurants (LatAm first, Argentina pilot). A restaurant signs up, picks a template, gets a hosted mobile menu + QR + printable PDF in under 20 minutes, then keeps prices and stock current in seconds. The pain it attacks: inflation means constant price edits, and printed menus go stale.

## Tech stack (pragmatic, one deployable)
| Layer | Choice | Why |
|---|---|---|
| Framework | Next.js 15 (App Router) + React 19 + TypeScript | One codebase for editor, public pages, API routes; server actions remove a REST layer |
| DB | SQLite via better-sqlite3 | Zero-ops, fast reads for public menus, trivially backed up (single file + WAL). Swap to Postgres (Drizzle/Prisma) when multi-instance is needed |
| Auth | Email + password (bcryptjs), HMAC-signed httpOnly cookie | No external dependency for MVP; replace with magic links/Auth.js later |
| QR | `qrcode` (PNG + SVG) | Server-side, always points to `/m/<slug>` so printed QR never goes stale |
| PDF | `pdfkit` | Server-side, no headless browser, ~50 ms render; 3 template layouts |
| Photos | Local disk uploads (`data/uploads`) served by a route | MVP; move to S3/R2 + image resizing for production |
| Styling | Hand-written CSS, mobile-first, Google Fonts on public page | Small payload, fast on 4G |
| Hosting | Single VPS/Fly.io/Railway with a persistent volume | SQLite needs a disk |

## MVP feature list (all built)
1. Restaurant account (signup/login/logout)
2. Menu editor: categories (food/drink/other, reorder), items (name, description, price in ARS, optional photo)
3. Bulk price update: scope (all / food / drinks / one category), % or fixed amount, rounding (none/10/50/100), preview table, confirm, apply (transactional)
4. One-tap out-of-stock toggle (optimistic UI; public page shows "Agotado")
5. Public mobile-first menu at `/m/<slug>` (server rendered, sticky category nav, lazy images, no client JS needed)
6. QR download (PNG up to 2000px, SVG) at `/m/<slug>/qr`
7. Print-ready A4 PDF at `/m/<slug>/pdf` (sold-out items omitted)
8. Three templates with branding: Clasico, Moderno, Rustico; logo, two colors, five fonts
9. Build-from-template onboarding: name + template + starter menu (Parrilla / Cafe / Pizzeria / blank) -> live menu in ~1 minute, then edit
10. Seed demo: Argentine parrilla, ARS prices

## Roadmap
**Week 1 (done in kickoff):** stack, DB schema, auth, editor, public page, QR, PDF, bulk pricing, templates, seed, e2e verification.
**Week 2 - Pilot-ready hardening:** deploy to a VPS with HTTPS + custom domain, backups (litestream), rate limiting on login, password reset by email, image resizing/WebP, drag-and-drop ordering, item-level "hide", error monitoring. Onboard 2-3 friendly restaurants in person.
**Week 3 - Pilot of 10 restaurants:** weekly check-ins, log time-to-first-menu and edits/week, fix top friction. Add CSV/Excel import of existing menus and Google-Sheets-like paste import. Menu scheduling (lunch/dinner hours).
**Week 4 - Monetisation:** pricing page, MercadoPago subscription (free tier: 1 template + watermark; paid: all templates, custom domain, PDF branding, ~USD 8-15/mo). Convert 5 of 10 pilots to paid.
**Later:** multilingual menus (ES/EN/PT, auto-translate with review), analytics (scans, views, top items), WhatsApp ordering (cart -> prefilled wa.me message), multi-location & staff roles, price history/audit log, allergens & dietary tags, AI menu import from a photo of the printed menu.

## Success metrics
- Time from signup to published menu < 20 min (currently ~1-2 min with a starter pack)
- 10 pilot restaurants live; >= 5 convert to paid
- Weekly price/stock edits per active restaurant >= 2 (proves it replaces the printed menu)

## Known MVP limits
- Single user per restaurant; SQLite single node; uploads on local disk; logos in WebP not embedded in PDF; no password reset yet; no CSRF tokens beyond Next server-action origin checks and SameSite=Lax cookies.

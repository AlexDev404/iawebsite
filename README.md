# EmDash Portfolio Template

A landing page built with [EmDash](https://github.com/emdash-cms/emdash) and the [EmVB](https://emvb.dev) visual page builder. Runs on any Node.js server with PostgreSQL and Cloudflare R2 media storage. Pages are designed in the EmDash admin; the template ships only a generic fallback landing page.

![Portfolio template work page](https://raw.githubusercontent.com/emdash-cms/emdash/main/assets/templates/portfolio/latest/work-light-desktop.jpg)

## What's Included

- EmVB visual page builder (Pages VisualBuilder in the admin) with Forms support
- One plain generic fallback page (“It works.” — the website is up and EmDash was successfully installed)
- SEO metadata and JSON-LD
- Dark/light mode

## Pages

| Page | Route |
|---|---|
| Homepage (EmVB page `home`, else the generic fallback landing page) | `/` |
| EmVB pages | `/:slug` (any other slug redirects to `/`) |
| 404 | fallback |

## Screenshots

| | Desktop | Mobile |
|---|---|---|
| Light | ![work light desktop](https://raw.githubusercontent.com/emdash-cms/emdash/main/assets/templates/portfolio/latest/work-light-desktop.jpg) | ![work light mobile](https://raw.githubusercontent.com/emdash-cms/emdash/main/assets/templates/portfolio/latest/work-light-mobile.jpg) |
| Dark | ![work dark desktop](https://raw.githubusercontent.com/emdash-cms/emdash/main/assets/templates/portfolio/latest/work-dark-desktop.jpg) | ![work dark mobile](https://raw.githubusercontent.com/emdash-cms/emdash/main/assets/templates/portfolio/latest/work-dark-mobile.jpg) |

## Infrastructure

- **Runtime:** Node.js
- **Database:** PostgreSQL (via `pg`, configured from `DATABASE_URL`)
- **Storage:** Cloudflare R2 (S3-compatible, via `S3_*` env vars)
- **Framework:** Astro with `@astrojs/node`

## Getting Started

Requires a reachable PostgreSQL database. Copy `.env.example` to `.env` and set `DATABASE_URL` (see the file for the local-development default):

```bash
bun install
bun dev
```

Open http://localhost:4321/_emdash/admin and complete the setup wizard. EmDash runs database migrations and applies the portfolio seed during setup. The site is available at http://localhost:4321.

## EmVB visual page builder

[EmVB](https://emvb.dev) (`@perkyzz/emvb`, plus the EmDash Forms plugin for Form elements) is registered in `astro.config.mjs`. After signing in to the admin, open **Pages VisualBuilder** and click **Set up EmVB** once to create its hidden `emvb_pages` collection, then create and publish pages from the editor — they are served at `/{slug}` by `src/pages/[slug].astro` (and at `/` for the slug `home`). The template's only non-EmVB page is a plain generic fallback page at `/` (“It works.” — the website is up and EmDash was successfully installed); every other slug without a published EmVB page redirects there. EmVB pages render inside the site layout, except blank-canvas pages, which render standalone. Theme Builder parts (headers/footers/popups) are not wired into `src/layouts/Base.astro` yet, so the template's own header and footer are used everywhere.

## Password sign-in (optional alongside passkeys)

EmDash's built-in admin auth is passkey-based; passkeys remain fully supported and optional here. This template adds plain email + password sign-in as an additional front door:

- `/login` — email + password form (creates the same EmDash session as a passkey login). Passkey sign-in remains available via the admin.
- `/account` — set or change your password (requires an existing session; first time, sign in with a passkey once via the setup wizard/admin, then set a password here).

Passwords are stored as scrypt hashes in the user's `data` JSON (`password_hash`) — EmDash users have no password column. Login is rate-limited (10 attempts per email+IP per 5 minutes, per process). New passwords must be 12+ characters. First-ever admin creation still goes through EmDash's setup wizard (passkey), after which a password can be set at `/account`.

## Docker

The `Dockerfile` builds a production image (Node runtime, non-root user) and `docker-compose.yml` runs it together with PostgreSQL:

```bash
docker build -t innovative-accts-landing .   # image only: innovative-accts-landing:latest
docker compose up --build -d                 # app + Postgres
docker compose logs -f app
```

The app listens on `0.0.0.0:8000` inside the container and is published on `${APP_PORT:-8000}` (default http://localhost:8000). Database data persists in the `pgdata` volume; uploaded media goes to Cloudflare R2 (values from `S3_*` env vars — see `.env.example`; set `S3_PUBLIC_URL` to the bucket's public domain — its `r2.dev` URL or a custom domain — to serve files directly from R2 instead of through the app from a private bucket). Set `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `EMDASH_ENCRYPTION_KEY`, and the `S3_*` R2 credentials in `.env` before deploying anywhere real — the defaults in `docker-compose.yml` are for local development only.

Note: EmDash serializes the database config into the server bundle at build time, and the Docker build passes no `DATABASE_URL`. At runtime Compose supplies both `DATABASE_URL` (which EmDash uses for migrations) and the standard `PGHOST`/`PGPORT`/`PGUSER`/`PGPASSWORD`/`PGDATABASE` variables (which the `pg` driver uses for the connection pool), so no credentials are baked into the image.

## Want Cloudflare Instead?

See the [Cloudflare variant](../portfolio-cloudflare) for a version that deploys to Cloudflare Workers with D1 and R2.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/emdash-cms/templates/tree/main/portfolio-cloudflare)

## See Also

- [All templates](../)
- [EmDash documentation](https://docs.emdashcms.com/)

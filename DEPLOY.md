# Deploy Trade Vex on Vercel

- A [Vercel](https://vercel.com) account
- This project pushed to GitHub, GitLab, or Bitbucket (recommended)

## Option A — Deploy from Git (recommended)

1. Push the repo to your Git provider. Ensure these are **committed**:
   - `package.json` and `package-lock.json`
   - `app/`, `components/`, `public/` (including all images)
   - `next.config.ts`, `vercel.json`, `tsconfig.json`, `postcss.config.mjs`
2. In Vercel: **Add New Project** → import the repository.
3. Vercel should auto-detect **Next.js**. Confirm:
   - **Framework Preset:** Next.js
   - **Build Command:** `npm run build`
   - **Install Command:** `npm install`
   - **Output Directory:** leave empty (Next.js default)
4. Click **Deploy**. No environment variables are required for this site.
5. After deploy, open the production URL and test the mobile menu and scroll links.

## Option B — Deploy with Vercel CLI

```bash
npm i -g vercel
cd passtrades
vercel login
vercel
```

Follow the prompts. For production:

```bash
vercel --prod
```

## Project files for Vercel

| File | Purpose |
|------|---------|
| `vercel.json` | Build commands, region, security/cache headers |
| `.nvmrc` | Node 20 for consistent builds |
| `package.json` `engines` | Node version requirement |
| `next.config.ts` | Next.js + Turbopack root for reliable builds |

## White-label / multi-tenant deploy

Each customer site should be its **own Vercel project** (own domain + env), not shared env across tenants.

On every project set at least:

| Area | Env vars |
|------|----------|
| Brand | `NEXT_PUBLIC_BRAND_NAME`, `NEXT_PUBLIC_BRAND_TAGLINE`, `NEXT_PUBLIC_BRAND_DOMAIN` (optional: `PRIMARY`, `ACCENT`, `LOGO_URL`, support email/WhatsApp) |
| Data / auth | `MONGODB_URI`, **unique** `MONGODB_DB_NAME`, **unique** `AUTH_SECRET` |
| M-Pesa | `MPESA_*` for that customer's Daraja app; `MPESA_CALLBACK_URL` must use **this** site's canonical `www` host |
| Admin | `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_NAME` (optional seed) |

Do **not** reuse one Mongo DB name or `AUTH_SECRET` across customer sites. M-Pesa callbacks must match that project's domain (Safaricom does not follow apex→www redirects).

## Troubleshooting

- **Build fails:** Run `npm run build` locally first and fix any errors.
- **Images missing:** Ensure everything in `public/` is committed (e.g. `forextrading.png`, `hands.png`, `assets.png`).
- **Old images after update:** Redeploy; static files are served from `public/` at the site root.
- **Wrong framework detected:** Set Framework Preset to **Next.js** manually in Project Settings → General.

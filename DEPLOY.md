# Deploy Pass Trades on Vercel

## Prerequisites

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

## Troubleshooting

- **Build fails:** Run `npm run build` locally first and fix any errors.
- **Images missing:** Ensure everything in `public/` is committed (e.g. `forextrading.png`, `hands.png`, `assets.png`).
- **Old images after update:** Redeploy; static files are served from `public/` at the site root.
- **Wrong framework detected:** Set Framework Preset to **Next.js** manually in Project Settings → General.

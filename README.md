# Trading site (white-label ready)

Next.js app with MongoDB, M-Pesa Daraja deposits/payouts, and a trading dashboard.

## Local setup

1. Copy `.env.example` to `.env.local` and fill in values.
2. `npm install`
3. `npm run dev`

## White-label / multi-tenant deploy

This codebase is meant to be published many times (one Vercel project per customer).

For each site, set:

- **Brand:** `NEXT_PUBLIC_BRAND_NAME`, `NEXT_PUBLIC_BRAND_TAGLINE`, `NEXT_PUBLIC_BRAND_DOMAIN` (plus optional `PRIMARY` / `ACCENT` / `LOGO_URL` / support contacts)
- **Isolation:** unique `MONGODB_DB_NAME` and unique `AUTH_SECRET` per site
- **Payments:** that customer's `MPESA_*` keys; `MPESA_CALLBACK_URL` must use **this** project's canonical www host

See `DEPLOY.md` for Vercel steps. Do not share one Mongo DB name or auth secret across tenants.

## Scripts

- `npm run build` — production build
- `npm run bootstrap:db` — seed admin account into the configured Mongo DB
# binarymaster
# binarymaster

# CNNCT & KO Property Management app

A web app for running CNNCT & KO, with three kinds of sign-in:

| Role | Sees |
|---|---|
| **CEO** | Everything: dashboard, properties, landlords, short-lets, maintenance, inspections, contractors, leads, accounts, and the Team page for giving people access. |
| **Employee** | Properties, short-lets, maintenance, inspections and contractors. Can add and update, not delete. No landlords, leads, accounts, fees, nightly rates or booking totals. |
| **Landlord** | Read-only view of their own properties, stays, maintenance, inspections and monthly statements. Can report a maintenance issue. |

The limits are enforced by the database (Supabase row-level security in `supabase/schema.sql`), not just hidden on screen. People sign in with a code sent to their email. The app installs on phones from the browser.

## Set it up
See [SETUP.md](SETUP.md).

## Develop
```
npm install
cp .env.example .env.local   # fill in your Supabase URL and key
npm run dev
```

## Tests
- Screens for every role against an in-memory stand-in for Supabase:
  `npx vite --config test/vite.config.mock.js --port 5180` then `node test/shots.mjs /tmp` and `node test/flows.mjs /tmp`.
- Database role rules on a plain local Postgres:
  `psql -f test/rls-stub.sql` (creates database `t` with stand-ins for Supabase's auth), then `psql -d t -f supabase/schema.sql`, then `psql -d t -f test/rls-test.sql`. Five permission errors are expected; each is a blocked action.

## Code layout
- `index.html` – page shell and styles
- `src/main.js` – the whole app: schema, views, forms, sign-in and roles
- `supabase/schema.sql` – tables, roles and access rules
- `supabase/templates/magic_link.html` – the sign-in email
- `public/` – icons, manifest and service worker for installing on phones

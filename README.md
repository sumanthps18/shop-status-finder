# ShopNear

A responsive shop status finder built with React, Vite, React Router, and Supabase. Browse shops without an account, manage multiple shops as an owner, and review listings from an admin workspace. English and Kannada are included.

## Run locally

Requires Node.js 22.12+ and npm.

```sh
npm ci
npm run dev
```

Open the printed local URL. With no Supabase configuration, development runs an explicitly labeled interactive demo. Choose **Explore dashboards → Preview owner / Preview admin**. Sample businesses, contact numbers, and statuses are fictional. Demo changes persist in your browser; other tabs on the same origin update automatically. Demo accounts provide no real authentication or shared database.

To open the demo even after configuring your real project, run `npm run dev:demo` (port 5174). `npm run build:demo` creates an explicitly labeled portfolio demonstration. Demo mode never sends changes to Supabase.

## Connect Supabase

1. Create a Supabase project.
2. Apply all files in `supabase/migrations/` in filename order to a **fresh** project using the SQL Editor or `supabase db push`. Existing projects apply only new migrations.
3. Copy `.env.example` to `.env.local` and enter the project URL and publishable/anon key:

   ```dotenv
   VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
   VITE_DEMO_MODE=false
   ```

4. Set Supabase Auth's Site URL and allowed redirect URLs for `/owner/dashboard` and `/reset-password`, for both localhost and your deployed domain. Enable email/password authentication and configure email delivery.
5. Restart the development server. Register an owner through the app and confirm the email. New accounts always receive the `shop_owner` role.
6. Assign your confirmed account as the sole administrator through the SQL Editor using `supabase/setup/assign-sole-admin.sql`.

Never put a service-role key or database password in a `VITE_*` variable; those variables are included in browser code. The application uses RLS and protected database triggers for authorization. It does not silently revert to sample data if a configured database fails.

See [Supabase setup and security](docs/SUPABASE.md) for schema, policies, storage, realtime, local Supabase, and administrator setup.

For the exact account setup, Vercel environment variables, remote admin URL, and steps you must complete in your own accounts, follow [Sole administrator and production deployment](docs/ADMIN_ACCESS_AND_DEPLOYMENT.md).

## Included workflows

- Public partial search by shop name, area, and phone; combined category/state/district/taluk/area/status filters; open shops first; detail pages and Google Maps directions.
- Email/password registration, login, logout, password recovery, protected routes, and database-backed roles.
- Multiple shops per owner, validated registration, coordinate entry and clickable OpenStreetMap location picker, image replacement/removal, profile editing, immediate status updates.
- Admin statistics, approval and rejection with optional notes, editing, disabling/removal, owner directory, and category CRUD.
- Pending/rejected/disabled shops hidden from public queries. Owner edits to public shop details require another review; changing only open/closed status preserves approval.
- Supabase Postgres Changes with cleanup, public invalidation broadcasts for hidden/removed listings, and periodic/focus revalidation after interrupted connections.
- Persistent English/Kannada interface, readable statuses, empty/loading/error states, responsive navigation, keyboard-friendly dialogs, and toast feedback.

Business hours are informational; statuses reflect explicit owner updates rather than an automatic schedule. Shop photographs are public business imagery. The map picker uses OpenStreetMap tiles, while shop pages and navigation use Google Maps without requiring a Maps JavaScript API key.

## Routes

| Audience | Routes |
| --- | --- |
| Public | `/`, `/search`, `/shop/:id`, `/categories`, `/about` |
| Authentication | `/login`, `/register`, `/forgot-password`, `/reset-password` |
| Owner | `/owner/dashboard`, `/owner/shops`, `/owner/shops/new`, `/owner/shops/:id/edit`, `/owner/profile` |
| Administrator | `/admin/dashboard`, `/admin/approvals`, `/admin/shops`, `/admin/owners`, `/admin/categories`, `/admin/settings` |

## Verification

```sh
npm test
npm run test:db
npm run build
npx playwright test
```

Browser tests use installed Edge on Windows and Playwright Chromium on other systems. Install the latter with `npx playwright install chromium`; set `PLAYWRIGHT_CHANNEL` to override the browser. The tests exercise real browser flows against the local demo, including cross-tab updates and mobile layouts. They do not prove hosted Supabase connectivity.

The PostgreSQL authorization suite is in `supabase/tests/authorization.test.sql`. `npm run test:db` executes all migrations, 45 authorization assertions, and five administrator-provisioning scenarios in PGlite (real PostgreSQL compiled to WASM), with minimal stand-ins for the Supabase service schemas and an assertion adapter. It verifies RLS and triggers, but not hosted authentication, storage HTTP validation, or realtime websocket delivery. Run `supabase test db` against a local Supabase stack for the pgTAP suite. See [QA checklist](docs/QA.md) for the separate, real-service checks before launch.

## Deploy to Vercel or Netlify

Both host configuration files are included. Use **Vite**, build command `npm run build`, and output directory `dist`.

1. Push this repository to your GitHub account.
2. Import it into Vercel or Netlify.
3. Add the two Supabase public environment variables to the hosting project and set `VITE_DEMO_MODE=false`.
4. Deploy, then add the deployment URL to Supabase Auth's Site URL and redirect allowlist.
5. Verify direct navigation and refreshing nested URLs, email confirmation/recovery, image uploads, owner isolation, and realtime changes from another browser session.

For a deliberate portfolio demonstration without Supabase, set `VITE_DEMO_MODE=true` at build time. This explicit setting overrides connection values. Live Vercel/Netlify builds require both public Supabase variables. A locally built, unconfigured production bundle shows a setup screen; preview accounts are unavailable in live mode. Builds reject privileged keys in public environment variables.

No passwords or privileged keys are embedded in this repository. Deployment requires your account configuration.

## Structure

```text
src/
  components/     Shared cards, layout, dialogs, shop form
  context/        Authentication, language, notifications
  hooks/          Realtime data lifecycle
  lib/            Supabase gateway, demo data, search/time helpers
  pages/          Public, owner, and admin routes
  translations/   English and Kannada dictionaries
supabase/
  migrations/     Schema, triggers, RLS, storage, realtime
  setup/          Trusted sole-administrator assignment
  tests/          PostgreSQL authorization assertions
tests/            Unit and repository tests
e2e/              Browser workflow tests
docs/             Setup and QA guidance
```

The public finder currently pages through authorized rows and combines filters in the browser. This is suitable for a local portfolio directory; a large regional deployment should move searching, facet counts, and pagination into database queries/RPCs. Search indexes are already included in the migration.

## Assets

The neighborhood illustration and fallback artwork are project-native SVGs. Demo photos are downloaded from Unsplash and used as illustrative category imagery, not photographs of the fictional businesses. See [asset credits](docs/ASSETS.md). DM Sans, Manrope, and Noto Sans Kannada font subsets and their open font licenses are bundled in `public/fonts` with system fallbacks.

# Sole administrator and production deployment

The administrator uses the same Supabase email/password login as shop owners. The database assigns one account the `admin` role; an email entered in the frontend, local storage, or signup metadata cannot grant this role.

Once deployed, your phone or computer loads the application from Vercel and connects directly to Supabase. Your development computer and `npm run dev` can be turned off. Approvals are database updates: they do not require a Git push, build, or redeployment.

## Review findings and changes

The original implementation already provided authenticated admin routes, owner isolation, pending shops, approval/rejection controls, confirmation dialogs, owner review labels, mobile layouts, and Realtime subscriptions. RLS restricted public shops to `APPROVED` and active. Signup forced `shop_owner` regardless of user metadata.

The review identified and addressed these specific gaps:

1. **Multiple admins and client role changes:** the original profile guard allowed signed-in admins to change roles. The new migration reserves role/email changes for trusted SQL/Auth maintenance and adds a unique partial index permitting at most one admin. The setup script validates a confirmed account before assigning it.
2. **Stale account permissions in the UI:** the current user's profile is now revalidated through a scoped Realtime subscription and on focus/periodically. A failed revalidation clears the cached privileged profile. RLS remains authoritative even before the UI catches up.
3. **Approval of changed content:** moderation now checks the reviewed row's `updated_at` in the database update. If the owner edits it before approval/rejection completes, the operation stops and asks for another review.
4. **Shared broadcast cleanup:** public invalidation listeners now share one channel with serialized cleanup, avoiding reuse of a channel while React is unmounting it.
5. **Accidental privileged frontend configuration:** Vite validates public environment variables before bundling. Secret keys, legacy service-role JWTs, and frontend password variables are rejected without printing their values.

The existing UI and technology stack are retained. Approval is **per shop**, not a separate approval of the Auth account: an owner can sign in and submit multiple shops, but each shop remains hidden until approved. The owner's dashboard displays each shop's pending/approved/rejected state and rejection reason.

## What you need to do once

You need access to your Supabase project, your Vercel account, your GitHub repository, and the inbox for your administrator email. Do not send passwords, service-role keys, or database passwords in chat.

### 1. Install the database schema

Open your project's **SQL Editor** in the [Supabase dashboard](https://supabase.com/dashboard).

For a fresh project, run these files in this order:

1. [`202611240001_initial_schema.sql`](../supabase/migrations/202611240001_initial_schema.sql)
2. [`202611260001_sole_administrator.sql`](../supabase/migrations/202611260001_sole_administrator.sql)

If the original schema is already installed, run only the second file. Do not rerun the initial schema or reset a live database. The second migration deliberately stops if more than one admin already exists; use the administrator setup script to choose the intended account, then rerun the migration. It never silently chooses an admin.

These migrations create the tables, ten categories, RLS policies, server-controlled timestamps, the public shop-image bucket with upload policies, and Realtime publication entries for shops, categories, and profiles.

Verify the installed state:

```sql
select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
  and tablename in ('profiles', 'shops', 'categories');

select tablename from pg_publication_tables
where pubname = 'supabase_realtime' and schemaname = 'public';

select indexname from pg_indexes
where schemaname = 'public' and indexname = 'profiles_one_administrator_idx';
```

All three tables should have `rowsecurity = true`; all three should appear in the publication; the admin index should be present.

### 2. Deploy the GitHub repository to Vercel

1. Sign in to [Vercel](https://vercel.com/new) and import `sumanthps18/shop-status-finder` from GitHub.
2. Select the **Vite** framework, repository root as the root directory, **Node.js 22.x**, build command **`npm run build`**, and output directory **`dist`**. The existing `vercel.json` supplies the SPA rewrite and security headers.
3. Add the following environment variables for **Production** (and Preview only if you intend those deployments to use the same database):

   | Variable | Value |
   | --- | --- |
   | `VITE_SUPABASE_URL` | Your Supabase project's HTTPS URL, already in your local `.env.local` |
   | `VITE_SUPABASE_ANON_KEY` | Your `sb_publishable_...` client key from `.env.local` (legacy `anon` also supported) |
   | `VITE_DEMO_MODE` | `false` |

   This is a Vite project: `NEXT_PUBLIC_*` variables do not configure it. The `ANON_KEY` variable name also accepts your newer publishable key. Do not add an admin password, service-role key, `sb_secret_...` key, or database password.
4. Deploy and retain the final HTTPS production URL. Use that stable production URL for your daily admin access, not a temporary preview URL.

Vite embeds public configuration at build time, so changing these values requires another deployment. Approving a shop does not.

### 3. Configure Supabase Auth for the production URL

In Supabase **Authentication → URL Configuration**:

- Set **Site URL** to `https://YOUR-DEPLOYED-DOMAIN`.
- Add these exact redirect URLs:
  - `https://YOUR-DEPLOYED-DOMAIN/owner/dashboard`
  - `https://YOUR-DEPLOYED-DOMAIN/reset-password`
- Keep `http://localhost:5173/**` only if you also use local development. Do not use a universal wildcard for production.

Under Authentication, keep email/password sign-in and email confirmation enabled. Configure your SMTP provider for sending confirmation and recovery messages to real shop owners. This account-level email configuration is required for dependable public registration; do not disable confirmation merely to bypass mail setup. Confirm Realtime is enabled and public broadcasts are allowed.

### 4. Register and assign your sole administrator

1. Open the deployed app's `/register` page and create your own account with the administrator email you selected. Set the password yourself.
2. Confirm the email from your inbox. Your account initially has the safe `shop_owner` role.
3. Open [`supabase/setup/assign-sole-admin.sql`](../supabase/setup/assign-sole-admin.sql), replace its single `target_email` assignment, and run the entire file in the Supabase SQL Editor. A personalized `assign-sole-admin.local.sql` may already be present in your local workspace; it is deliberately ignored by Git.
4. Verify the script returns exactly **your** account ID/email with role `admin`.
5. Sign out and sign back in to the deployed application, then open `/admin/dashboard`.

The script rejects missing, unconfirmed, or ambiguous accounts before changing any existing admin. It demotes any previous administrator and promotes the intended one in a transaction. Reuse this script only from trusted SQL access to deliberately transfer sole administration. Application admins cannot delegate this privilege from the browser.

### 5. Use the admin dashboard from anywhere

Bookmark `https://YOUR-DEPLOYED-DOMAIN/admin/dashboard` on your phone and computer. Sign in with your selected email and password. Open **Shop approvals** to review pending listings, inspect owner/contact/location details, and approve or reject with a reason. Confirm the action in the dialog and look for the success message.

**All shops** provides pending, approved, and rejected filters, plus disable/edit controls. **Shop owners** lists owner name, email, phone, registration date, and shop count. Owners receive changes through Supabase Realtime; customers see newly approved active shops automatically. An admin role change is also reflected in the signed-in account's UI.

Test a real owner's pending shop in a second browser before announcing the site: approve it, verify the owner view changes, and verify a signed-out customer can see it. Reject or disable a test listing and verify it disappears from public results. The local demo and PostgreSQL/WASM tests do not substitute for this hosted integration check.

## What remains account-dependent

The source code, SQL, tests, and host configuration can be prepared and pushed here. Running SQL in your project, configuring email, creating your password, confirming your inbox, importing the project into your Vercel account, and setting the final production Auth URLs require your account access. These tasks are ready to perform; a live deployment is not claimed until it is observed working.

## Official references

- [Vercel: Vite deployment and SPA routing](https://vercel.com/docs/frameworks/frontend/vite)
- [Supabase: Auth redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)
- [Supabase: public versus privileged API keys](https://supabase.com/docs/guides/getting-started/api-keys)
- [Supabase: Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)

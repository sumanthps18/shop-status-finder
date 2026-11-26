# Supabase setup and security

The React client connects directly to Supabase Auth, PostgreSQL, Storage, and Realtime. There is no custom application server. The local demonstration uses browser storage and fictional records; it is separate from this production data path.

## Create the backend

1. Create a Supabase project. Keep its database password and secret/service-role key out of the frontend and Git.
2. Apply every SQL file in `supabase/migrations/` in filename order using the Supabase SQL editor in a fresh project, or use the CLI. Existing installations apply only migrations they have not run:

   ```sh
   supabase login
   supabase link --project-ref YOUR_PROJECT_REFERENCE
   supabase db push
   ```

3. Copy `.env.example` to `.env.local`, set your Supabase URL and public client key, then restart Vite. A Supabase **publishable** key is preferred; a legacy **anon** key also works. Neither grants administrator access: database policies check the signed-in user. Never put a secret or service-role key in a `VITE_` variable.
4. In Authentication → URL configuration, set the deployed app URL as Site URL and add your permitted callback URLs, including your deployment origin and `http://localhost:5173/**` for local development. Use exact production origins, not unrestricted production wildcards.
5. Enable email/password login and email confirmation. Configure production SMTP and appropriate email rate limits before launch. Password recovery must be allowed to redirect back to the app's reset-password page.
6. Keep Realtime enabled and allow public broadcast channels. The migrations add `shops`, `categories`, and `profiles` to the `supabase_realtime` publication and create the `shop-images` bucket automatically.

The migration seeds only categories. Production starts with no shops or fake accounts. Normal visitors can browse without authentication; registrations create shop-owner accounts.

## Sole administrator

Register your account and confirm its email, then run [`setup/assign-sole-admin.sql`](../supabase/setup/assign-sole-admin.sql) in the trusted SQL Editor with the intended email. This validates the account and assigns sole administration atomically. A unique partial index permits at most one administrator; signed-in clients, including admins, cannot change roles or spoof profile email. Only trusted database maintenance can transfer administration.

Verify exactly your account is returned. Sign out and back in, then open `/admin/dashboard`. Admin privileges come from the protected `profiles` table, never `user_metadata.role`. See [the step-by-step production guide](ADMIN_ACCESS_AND_DEPLOYMENT.md).

## Data and approval model

| Table | Access |
| --- | --- |
| `profiles` | An authenticated user reads/updates their own name and mobile number. The admin can read owner registrations. Roles are managed only through trusted SQL, and email comes from Auth; neither can be changed by a browser client. |
| `categories` | Everyone can read. Only admins can insert, rename, or delete. A referenced category cannot be deleted. |
| `shops` | Visitors read only `APPROVED` + active rows. Owners additionally read and update their own shops. Admins manage every shop. |

Each shop belongs to one owner, and there is no unique constraint on `owner_id`; one account can create many shops. Each row has independent location, hours, image, moderation, status, and timestamps. Locations use explicit latitude/longitude bounds, and required fields also have database constraints.

Owner inserts must be `PENDING` and active. Owners cannot set approval, rejection notes, activation, ownership, or identities through direct API calls. Owners may change status without losing approval. Changes to other shop content, including name, address, category, hours, and the image path, return the shop to `PENDING` and clear any previous rejection note. The admin can then approve the changed listing. Rejected shops can be edited and resubmitted through the same path. Approval clears private rejection notes before a row becomes public.

All timestamps are database-generated. `status_updated_at` changes only when `status` actually changes; sending a fabricated timestamp from the browser does not affect it. `created_at` cannot be rewritten through updates.

The moderation UI sends the reviewed `updated_at` value as an atomic update condition. A concurrent shop change blocks approval/rejection and requires review of the current listing.

## Images

`shop-images` is a **public bucket for non-sensitive storefront photographs**. An uploaded photograph can be accessed through its public URL even while its associated shop awaits approval. Approval controls listing visibility, not image secrecy. Do not upload identity documents or private owner information.

The bucket accepts JPEG, PNG, and WebP files up to 5 MiB. Paths start with the owner's UUID, for example `OWNER_UUID/UNIQUE_IMAGE_UUID.webp`. Policies restrict listing, uploading, replacement, and deletion to that owner's directory, with an administrator override. An approved listing's object path cannot be silently overwritten; replacing its image uses a new random path and a shop update that returns it to review. Store both the public URL and object path on the shop. Clean up a replaced object after the database update succeeds, and delete failed-upload orphans when saving a listing fails. Deleting a database shop does not automatically remove its Storage object; use the Storage API for object deletion rather than deleting rows in `storage.objects`. HTTPS URLs are required except for loopback HTTP URLs used by the local Supabase stack.

## Realtime behavior

Postgres Changes respects each subscriber's row permissions. Owner status changes reach authorized viewers, and the client refetches authoritative records. When an admin disables a listing or an owner edit returns it to pending, the new row is no longer readable by visitors and a row subscription alone may miss that removal.

The migration also sends `shops_changed` on the public `shops:public` broadcast channel whenever a previously or currently public shop changes. The payload contains only `shop_id`, never an owner profile, rejection reason, or hidden shop content. Subscribe with `private: false`. A public broadcast can be sent by visitors too, so treat it **only as a cache invalidation hint**, never as authoritative data or authorization. Refetch using Supabase and RLS. Unsubscribe from both channels on component teardown. A periodic/focus refetch can recover from dropped connections.

## Run database authorization tests

The supplied pgTAP test exercises anonymous reads, owner isolation, forged signup roles, direct role escalation, forged timestamps, moderation bypass, content reapproval, normal-user writes, and admin moderation.

On a machine with Docker and the Supabase CLI:

```sh
supabase start
supabase db reset
supabase test db
supabase stop
```

`db reset` recreates the **local development database**; do not use a linked production reset. Tests run in a transaction and roll back their fixtures. A working Supabase database is required to execute them; static frontend builds cannot verify RLS or hosted Realtime.

Before launch, also verify two real authenticated owner accounts cannot update each other's shops or image objects, and open a signed-out browser beside an owner dashboard to confirm status changes and admin removals arrive without refresh.

## Deployment

Use the repository's Vercel or Netlify configuration. Set the same Supabase public environment variables in the hosting dashboard, run `npm run build`, and publish `dist`. Vite substitutes these variables at build time, so rebuild after changing them. Set Supabase's production Auth Site URL and recovery redirect allowlist to the deployed origin. A static host rewrite must serve `index.html` for React Router URLs such as `/shop/:id` and `/owner/dashboard`.

## Official references

- [Supabase Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Database and public Realtime Broadcast](https://supabase.com/docs/guides/realtime/broadcast)
- [Storage access control](https://supabase.com/docs/guides/storage/security/access-control)
- [Storage object ownership](https://supabase.com/docs/guides/storage/security/ownership)
- [Auth redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)

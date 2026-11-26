# Verification record

Admin security changes verified locally on 26 November 2026.

| Check | Result |
| --- | --- |
| Production Vite build with the supplied Supabase configuration | Passed |
| Vitest search, time, image, repository, moderation, Realtime lifecycle, and public environment tests | 87 passed |
| Both SQL migrations in PostgreSQL/WASM (PGlite) | Passed |
| PostgreSQL authorization assertions | 45 passed |
| Administrator assignment validation/transfer scenarios | 5 passed |
| Playwright desktop and mobile workflow tests | 8 passed |
| Dependency audit after updates (25 November; dependencies unchanged since) | 0 reported vulnerabilities |
| Public Supabase Auth settings endpoint | Reachable, email enabled, signup enabled |
| Supplied Supabase public schema | App tables absent; migration still required |

Browser workflows cover partial search, combined filters, empty results, detail links, persisted Kannada language, route guards, cross-tab status changes, multiple-shop creation, approval/rejection/disable, category create/delete, image replacement/removal, map coordinate selection, profile editing, and public hiding after owner content edits. Desktop and phone screenshots were reviewed. Browser tests use isolated demo data and do not write to the user's Supabase project.

PGlite runs the actual migrations, RLS policies, grants, and triggers. The new checks include admin attempts to delegate/demote roles, direct email spoofing, a second administrator, forged metadata, and safe provisioning failures/transfers. Minimal test tables/functions represent Supabase-owned Auth, Storage, and Realtime schemas. This proves PostgreSQL logic, not hosted service integration. Email confirmation/recovery delivery, Supabase Storage uploads and MIME enforcement, and Supabase Realtime websocket delivery still require testing against the configured hosted project after migration.

Unit tests additionally verify atomic moderation against the reviewed database timestamp, handling of zero-row updates, shared broadcast channel teardown/reacquisition, and rejection of frontend secret credentials without echoing their values. Auth profile changes are subscribed to and revalidated on focus/periodically; live role transfer across devices remains part of hosted verification.

The publishable key cannot apply administrative SQL. No admin password or service-role key was embedded, and `.env.local` and the personalized `*.local.sql` setup file are excluded from Git. No live Supabase tables or business records were created during verification. Follow [the production setup guide](ADMIN_ACCESS_AND_DEPLOYMENT.md) for the remaining account-dependent steps.

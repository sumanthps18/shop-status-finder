# Verification record

Verified locally on 25 November 2026.

| Check | Result |
| --- | --- |
| Production Vite build with the supplied Supabase configuration | Passed |
| Vitest search, time, image, and repository tests | 63 passed |
| Full SQL migration in PostgreSQL/WASM (PGlite) | Passed |
| PostgreSQL authorization assertions | 37 passed |
| Playwright desktop and mobile workflow tests | 8 passed |
| Dependency audit after updates | 0 reported vulnerabilities |
| Public Supabase Auth settings endpoint | Reachable, email enabled, signup enabled |
| Supplied Supabase public schema | App tables absent; migration still required |

Browser workflows cover partial search, combined filters, empty results, detail links, persisted Kannada language, route guards, cross-tab status changes, multiple-shop creation, approval/rejection/disable, category create/delete, image replacement/removal, map coordinate selection, profile editing, and public hiding after owner content edits. Desktop and phone screenshots were reviewed. Browser tests use isolated demo data and do not write to the user's Supabase project.

PGlite runs the actual migration, RLS policies, grants, and triggers. Minimal test tables/functions represent Supabase-owned Auth, Storage, and Realtime schemas. This proves PostgreSQL logic, not hosted service integration. Email confirmation/recovery delivery, Supabase Storage uploads and MIME enforcement, and Supabase Realtime websocket delivery still require testing against the configured hosted project after migration.

The publishable key cannot apply administrative SQL. No admin password or service-role key was embedded, and `.env.local` is excluded from Git. No live Supabase tables or business records were created during verification.

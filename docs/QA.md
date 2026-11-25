# ShopNear verification guide

This is an executable manual checklist, not a record that every scenario has passed. Browser checks and live Supabase checks must be recorded against the actual environment used. `npm run build` checks bundling; it does not validate database permissions, email delivery, or realtime delivery.

## Local demo walkthrough

Start with `npm install` and `npm run dev`. Leave the Supabase environment variables unset to use the clearly labelled browser-local demo. Demo actions modify local browser storage; they do not create accounts or update Supabase.

1. Open `/`. Search for a partial shop name, area, and phone number. Combine category, location, and status filters; check that open shops appear first. A search without matches should show an empty state and a way to reset filters.
2. Open a shop. Check its description, address, hours, status timestamp, phone link, map, and Google Maps directions. Navigate back and confirm the selected filters still make sense.
3. Change the interface to Kannada. Browse search, details, login, and dashboard pages. Refresh and verify the language persists. Shop names and owner-supplied descriptions remain in their original language.
4. On `/login`, choose the owner preview. Check that multiple shops appear and each has its own status, review state, location, and timestamp. Change one shop's status; verify the others are unchanged.
5. Open the public directory in a second tab of the same browser. Change an approved shop's status in the owner tab. The public tab should update without manual refresh. Demo cross-tab updates use browser events, not Supabase Realtime.
6. Add a shop with valid details. Select a point on the map or enter coordinates. Verify it appears as pending in the owner workspace and is absent from the public directory. Add a second shop to the same account.
7. Try incomplete fields, invalid phone numbers, out-of-range coordinates, and non-image/oversized uploads. Submit must be blocked with useful feedback. Reject the browser location permission and verify manual coordinates and map selection remain usable.
8. Replace a shop image, save, and reopen the editor. Remove the image, save, and verify its removal persists. An approved shop's content edits should move it back to pending review.
9. Log out and choose the admin preview. Inspect a pending shop, approve it, and verify it becomes visible publicly. Reject another with a reason; verify the owner sees the reason.
10. Disable an approved shop and verify it disappears publicly. Re-enable it and verify it returns. Review a removal confirmation, cancel once, then remove a test shop and confirm it disappears.
11. Add and rename a category. An unused category can be deleted after confirmation. A category with shops cannot be deleted until those shops are reassigned.
12. Edit the owner profile and refresh. Check that the saved name and phone persist. Sign out and verify owner/admin routes require authentication again.

## Live Supabase end-to-end run

Use a disposable Supabase test project, apply the migration, and configure the frontend as described in [SUPABASE.md](SUPABASE.md). Use two distinct owner accounts, one separately provisioned admin account, and an anonymous browser profile. Do not use a service-role key in the application or in the anonymous/owner test clients.

| Scenario | Action | Expected result |
| --- | --- | --- |
| Registration | Register owner A using email and password; complete email confirmation if enabled. | A profile exists with `shop_owner`, regardless of any client-supplied role metadata. The app reaches the owner workspace. |
| Login and session | Sign in, refresh a protected route, then sign out. | Session resumes after refresh; protected routes require login after logout. |
| Password recovery | Request a reset, follow the real email link, set a new password, and sign in again. | Recovery reaches `/reset-password`; the new password works. No password is stored in public tables. |
| Multiple shops | Owner A creates two shops with different hours, images, and coordinates. | Both belong to A, start pending, and have independent status and timestamps. |
| Pending privacy | Anonymous browser and owner B request A's pending shop directly by ID and through search. | The row is unavailable to both; A and the admin can inspect it. |
| Approval | Admin approves A's first shop. | It appears in anonymous search and its details route. The second pending shop stays private. |
| Rejection | Admin rejects the second shop with a reason. | A sees the rejected state and reason. Anonymous visitors cannot read the row. |
| Content resubmission | A edits a description/address/image of the approved shop. | It returns to pending and disappears publicly until approved again. |
| Realtime status | Keep approved shop details open anonymously; A toggles open/closed. | Status and the server timestamp update without a reload; only that shop changes. |
| Public removal | Keep the directory and details open anonymously; admin disables or deletes the visible shop. | The shop disappears or becomes unavailable without exposing the hidden row. Broadcast invalidation covers RLS-hidden transitions. |
| Reconnect | Disconnect the viewing browser briefly, change a status elsewhere, and reconnect/focus it. | The client revalidates and converges to current database state. Realtime subscriptions are cleaned up when routes unmount. |
| Image upload | A uploads a valid image, replaces it, and removes it. | Storage paths use A's UUID folder. The database holds path/URL only. Old-file cleanup is attempted after successful replacement. |
| Admin image edit | Admin replaces an image on A's shop. | The upload uses A's folder and the shop update succeeds under admin policies. |
| Upload limits | Upload a disallowed MIME type or a file over 5 MB through the API directly. | Storage rejects it even if frontend checks are bypassed. |
| Cross-owner writes | Owner B tries to update A's shop, status, image object, or ownership through direct REST/Storage API calls. | RLS denies the operation and data remains unchanged. |
| Privilege escalation | Owner A tries to change their profile role, approval state, active flag, ownership, or server timestamps directly. | Database policies/triggers deny protected changes. |
| Anonymous writes | Anonymous client attempts inserts/updates/deletes to shops, categories, and profiles. | All writes are denied. Only approved and active shops are readable. |
| Category integrity | Admin tries to delete a category referenced by a shop. | Foreign-key protection prevents deletion; unused categories can be deleted. |
| Approval race | Open an admin confirmation, then change/remove that shop in another admin tab. | The first tab asks for a fresh review instead of applying a stale confirmation. |

Run the SQL security checks described in `SUPABASE.md` as well. UI route guards alone do not prove RLS enforcement.

## Responsive and accessibility review

- At 360 px, 768 px, and desktop widths, inspect search, details, owner cards, forms, and admin tables. Tables may scroll within their container; the whole page should not overflow horizontally.
- Use the keyboard for navigation, filters, forms, status controls, and modal actions. Focus should remain visible. Confirmation dialogs should trap focus, close on Escape when idle, and restore focus to their trigger.
- During saving, form controls and confirmation actions should prevent duplicate submissions. Admin edit dialogs must stay open while saving.
- Confirm that labels describe every form field; status and approval states include text rather than relying on colour. Browser zoom at 200% should keep primary tasks usable.
- Check loading, empty, denied-access, missing-shop, invalid-form, upload-failure, and network-error states. Verify an API error never silently switches the app into demo mode.

## Deployment smoke test

On the intended Vercel or Netlify URL, open `/search`, a shop URL, `/login`, and a protected dashboard URL directly in a new tab. SPA routing must work without a host 404. Verify the exact origin is present in Supabase Auth redirect URLs; exercise signup confirmation and password reset on that origin. Repeat the anonymous realtime and approval/privacy checks against the deployed build.

Record the date, commit/build, deployment URL, browser/device, Supabase project, checks completed, and any failures before describing a live deployment as verified.

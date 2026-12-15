# Handoff: FORM Training Schedule

Last updated 2026-12-15 (second pass). Latest commit when written: `2a3231e`. The new pages below are **not committed yet**.

**Your main job, Codex:** connect the new owner dashboard, account page and password reset to Supabase. They run on sample data today. See [Connecting the new pages to Supabase](#connecting-the-new-pages-to-supabase).

## Rules from the owner — read first

These come straight from the repo owner. Follow them over anything else in this file.

1. **Do not touch `index.html`.** It is the original project and must stay as committed. Copy from it if you need to, but never edit it.
2. **Supabase is the backend and stays linked.** Member progress is saved in the Supabase tables (`workout_sessions`, `workout_sets`, `workout_calendar_skips`). Do not replace that with browser storage, user metadata or anything else. Do not change the project URL, the key loading or the client setup in `signin.js`.
3. **Scope on the existing sign-in page: layout and visuals only.** Styling plus header and footer markup. Do not change the JavaScript logic in `signin.js` or `assets/workout-logging.js`, the element IDs they use, RPC calls or SQL without the owner asking. The owner **has** asked for the new pages (owner dashboard, account, password reset) to be connected, so that work is in scope.
4. **No speculative fixes.** "If you can't fix anything, don't." Only change something you can show is broken and can verify. Say so when something can't be verified.
5. **No database access.** The Supabase connector could not be signed in, and the owner does not want to change the project link. So the live database state is **unknown**: which migrations are applied, which programs exist. Don't assume. Ask, or say what you'd need.

## What the project is

A static site (GitHub Pages: `ramez961/Training-Schedule`) for FORM Athletic Club, with no build step.

| File | Role |
|---|---|
| `index.html` | **Original, standalone** five-day checklist. Week calendar, "Skip today" rearrangement with recovery rules, set ticks, weights, exercise GIF demos. Saves to `localStorage` only. All CSS and JS inline. **Do not edit.** |
| `signin.html` + `signin.js` + `signin.css` | Member portal on Supabase. Sign in → `form_access_state` RPC decides the screen: `signed_out`, `active` (member), `owner`, `owner_mfa_required`, `trainer`, `renewal_required`, `unavailable`. |
| `assets/workout-logging.js` | Signed-in member view (`window.mountFormWorkout`): loads the member's `program_assignments`, shows the week calendar, starts workouts (`form_schedule_workout`), logs sets (`form_save_workout_set`), skip/undo (`form_skip_workout_today` / `form_undo_workout_skip`), reset (`form_reset_workout_checks`), training days (`form_set_training_days`). Builds its DOM in JS. |
| `assets/member-schedule-planner.js` | `window.formBuildSkipPlanner(template, groups)`: the skip-and-rearrange planner, a generalised copy of the one inline in `index.html`. |
| `assets/member-exercise-demos.js` | `window.formExercisePreview(exercise)`: GIF thumbnail plus demo dialog. Its guide data duplicates `FORM_GUIDES` in `index.html`. |
| `owner.html` + `assets/owner.js` | **New.** Owner dashboard: stat tiles, workouts and payments charts, "Needs attention" list, searchable members table. Clicking a member's name opens a side panel to renew (record a payment), extend for free, suspend, cancel or reactivate. Runs on sample data. |
| `account.html` + `assets/account.js` | **New.** Account page: profile, membership history, password change, two-step sign-in status, sign out everywhere, weight-unit preference, data download, deletion request. Runs on sample data. |
| `reset-password.html` | **New.** Two steps: ask for an email, then (opened from the emailed link) set a new password. Script is inline. |
| `404.html` | **New.** GitHub Pages "not found" page. Paths are absolute (`/Training-Schedule/…`) because Pages serves it at any depth. Only looks right on the live site. |
| `assets/backend.js` | **New. The only file that should talk to Supabase for the new pages.** `window.FormBackend` with `owner`, `account` and `auth` groups. Every function has a comment naming the table, RPC or auth call to use. Today it returns in-memory sample data (`mode: 'preview'`). |
| `assets/ui.js` | **New.** Shared helpers (`window.FormUI`): safe element builder (text only, no `innerHTML`), date and money formatting, the membership-status rule, toast, confirm dialog, the column chart. |
| `assets/brand.css` | **New.** Fonts, tokens, club strip, header, footer, card, buttons and inputs, split out of `signin.css` so every page shares one cached file. `signin.css` now holds only sign-in-page styles and loads after it. |
| `assets/app.css` | **New.** Styles for the dashboard and account pages. |
| `assets/supabase-config.local.js` | **Gitignored.** Sets `window.formLocalSupabaseKey` for local use. Not deployed. |
| `supabase/migrations/*.sql` | Six migrations: accounts and memberships (owner needs MFA/aal2), catalog and programs, workouts, private progress and photos, trainer access, member calendar controls. RLS on every table; all writes go through `security definer` functions with `search_path = ''`. |
| `supabase/import-original-program.sql` | Imports the `index.html` program (Upper A, Lower A, Upper B, Lower B, Specialization) as a published program. |

The Supabase project URL is `https://bpzyecaavzdfxxceqwwh.supabase.co`, in `signin.js`. The publishable key comes from `supabase-config.local.js` or is pasted into the "Connect this tab" form (kept in `sessionStorage`). The auth session lives in `sessionStorage` under `form:auth`.

## What was done in this session

All committed. Only visual changes reached the repo:

- **`signin.css` + `signin.html` header/footer: `index.html` branding on every screen.** Club strip, "FORM™" header with "Training checklist" (→ `./`) and "Explore the club ↗" links, footer, skip link, theme colour, touch icon and font preloads. The tokens match `index.html`: `--paper #f9fffe`, `--ink`, `--accent #00ffa8`, `--green #007b52`, `--line #dadde2`, `--surface`. Buttons and inputs use 4px corners. The sign-in, owner and MFA screens use a white card with a 4px green top border, like the `index.html` dialogs, under a "YOUR TRAINING COMPANION" eyebrow made with CSS on the `.accent` div.
- **Member view restyled to the `index.html` layout.** The `signin.css` section headed "Member view" only applies while `#member-dashboard` is visible (`:has(#member-dashboard:not([hidden]))`). It covers the full-width 880px layout, big title, day tiles, bright green Skip button, exercise cards with a 112px demo column, the progress bar moved under the title with flex `order`, set-logging inputs, the demo dialog, and mobile breakpoints at 600px and 350px.
- **Text fix:** "45в°" → "45°" in `assets/member-exercise-demos.js` and `MEDIA-SOURCES.md`. **`index.html` still contains "sled 45в°"** (two places, line 41), left alone under rule 1.

Tried and fully reverted. Do not redo these:

- Adding sign-in and per-account progress to `index.html` (broke rule 1).
- Replacing the Supabase member view with an `index.html`-style checklist that saved to `auth.updateUser` user metadata (broke rule 2).

### Second pass (not committed)

- **New pages:** `owner.html`, `account.html`, `reset-password.html`, `404.html`, with `assets/backend.js`, `assets/ui.js`, `assets/owner.js`, `assets/account.js`, `assets/app.css`. They use the same branding as `index.html`. Every page shows a yellow "Preview data" banner while `FormBackend.mode` is `'preview'`; it disappears when you set `mode: 'live'`.
- **`signin.html` links:** "Account" in the header, "Forgot your password?" under the sign-in button (inside `#sign-in`), and "Open the owner dashboard" at the top of `#activate-membership`, the form only owners see. No script changes. `signin.js` only looks these forms up by ID.
- **Load time:** shared `assets/brand.css`; `preconnect` to jsDelivr and the Supabase project in `signin.html`; `decoding: 'async'` on the lazily loaded exercise GIFs. All new-page scripts use `defer`. On a local server the sign-in page loads in about the same time as before. It was already light: about 150 KB of its own files plus the 218 KB Supabase library. The preconnects only help on a real network, which wasn't measured.
- **Exercise GIFs:** the owner asked that every needed GIF from `hasaneyldrm/exercises-dataset/videos` be in `assets/`. Checked: all 32 program exercises map to one of the 30 GIFs in `assets/exercises/` (two pairs share a GIF). Every referenced file exists and is a valid GIF, and none is unused. Nothing new was downloaded. They were not converted to a smaller format: no converter is installed, and `MEDIA-SOURCES.md` records that they are unedited.
- **Tested in a browser on sample data:** renew moves an ended member to Active and the counts update. A renewal for a member whose access hasn't ended yet starts when the current period ends. Extending to an earlier date is refused with the database's own message. Suspend goes through the reason dialog. On the account page, mismatched passwords are blocked and profile saves work. Both password-reset steps work. No horizontal scrolling at 375px. Not tested: anything against the real Supabase project.

## Connecting the new pages to Supabase

Work only in `assets/backend.js`. The pages call these functions and depend only on their names and return shapes. Replace each body with the call named in its comment, then set `mode: 'live'`.

1. **Load the client.** Add the same Supabase `<script>` that `signin.html` uses to `owner.html`, `account.html` and `reset-password.html`, before `backend.js`. Create the client with the same URL, key loading and `sessionStorage` `form:auth` storage as `signin.js`, so a session from the sign-in page carries over. Reuse that setup; don't invent a new one (rule 2).
2. **Owner pages need the owner state.** `owner.requireOwner()` must call `form_access_state` and return `{ ok: true }` only for `'owner'`, which means the owner role plus MFA at aal2. Otherwise return `{ ok: false }` and the page goes to `signin.html`.
3. **`owner.listMembers()`** returns `[{ id, first_name, last_name, contact_email, phone, created_at, memberships: [...], program: { title, starts_on } | null }]`. A single `profiles` select that embeds `memberships` and `program_assignments → programs(title)` works under the existing RLS. Leave out profiles that have an owner or trainer row in `user_roles`.
4. **`owner.listCompletedWorkouts(sinceIso)`** returns `[{ member_id, workout_number, completed_at }]` from `workout_sessions` where `state = 'completed'`. The dashboard asks for the last 190 days. If the volume gets large, a `security definer` RPC that returns daily counts would be lighter; that's an owner decision.
5. **Membership changes go through the existing RPCs:** `form_record_membership` (renew), `form_extend_membership`, `form_set_membership_status`. Pass the arguments named in the comments. The UI sends `endAt` as the exclusive end: midnight after the chosen last day, local time. That's the same rule `signin.js` already uses for the "Activate membership" form. The server's error messages are shown to the owner as they are.
6. **Account:** `getAccount` combines `auth.getUser()`, `form_access_state`, the member's `profiles` row and their `memberships`. `updateProfile` updates the six columns members are allowed to change. `changePassword` uses `auth.updateUser({ password })`. Sign-out uses `auth.signOut({ scope: 'global' | 'local' })`.
7. **Password reset:** use `auth.resetPasswordForEmail(email, { redirectTo: 'https://ramez961.github.io/Training-Schedule/reset-password.html' })`. Add that URL to Supabase Auth → URL configuration → Redirect URLs. On that page, create the client with `detectSessionInUrl: true`. Have `isRecoveryLink()` return true after the `PASSWORD_RECOVERY` auth event instead of `?mode=update`.

**Needs the owner's decision first** (these need SQL, which rule 3 forbids without a request):

- **Members can't read their own `memberships` rows** under current RLS. Only the owner can. The account page's Membership section needs a new read policy, or a `security definer` RPC that returns only the caller's periods.
- **Preferences (`weight_unit`)** have nowhere to be stored. It could be a column on `profiles`, or kept per device.
- **Data export** must gather the member's rows across tables. A single RPC is cleanest.
- **Account deletion request** has no table or function. Options: a `deletion_requests` table, an email to the club, or an Edge Function. `profiles.id` uses `on delete restrict`, so real deletion also needs a plan for history and audit rows.
- **Dashboard figures are computed in the browser** from the two lists above. That's fine at this club's size. An RPC can replace it later without changing the page.

How the dashboard figures are defined (`assets/owner.js` → `figures()`):

- **Active:** the member has an `active` period covering now (the same test as `form_private.has_active_membership`).
- **Expiring:** active, and access ends within 7 days, counting back-to-back renewals.
- **Ended:** access ended inside the chosen range.
- **New:** first paid period started inside the range.
- **Payments:** sum of `amount_paid` by `paid_on` inside the range, per currency, excluding cancelled periods.
- **Renewal rate:** periods that ended in the range and were followed by a new period starting within 7 days.
- Every figure is compared with the previous period of the same length.

## Open issues found by review (not fixed)

Each needs the owner's go-ahead, and most fall outside the visuals-only scope.

1. **Members on the live site get the "Connect this tab to Supabase" key form.** `supabase-config.local.js` is gitignored and never deployed, so visitors must paste a publishable key. Gitignoring it looked deliberate. Publishable keys are designed to be public, but this is the owner's decision.
2. **Rest days show as "Skipped" after a skip** in `assets/workout-logging.js:233` (calendar label) and `:292` (panel heading). The rearranged plan stores `null` for every rest day it creates, and the code treats any `null` override as "Skipped". Only the actual `skipped_on` date should read "Skipped". `index.html` gets this right by checking its `skips` list. This is a logic fix, so ask before changing it.
3. **The database trusts the browser's rearranged plan.** `form_skip_workout_today` checks the dates and that the workout numbers exist, but not the recovery rules (max 3 training days in a row, a gap between same-group sessions). Low risk: it only affects the member's own calendar.
4. **Workout type is guessed from the title:** `/lower|leg/i` on the title in `workout-logging.js:94`. That works for the imported program but is fragile.
5. **`today` is fixed when the page loads** (`signin.js` → `mountFormWorkout`). If a tab stays open past midnight, Skip and Start act on the previous day.
6. **Duplicated logic:** the planner (`index.html` inline vs `member-schedule-planner.js`) and the exercise guide data (`index.html` vs `member-exercise-demos.js`). For the 5-day template they were checked identical across 160 skip scenarios.
7. **`supabase/README.md` is out of date.** It says there are five migrations and that calendar logic "does not yet write to Supabase"; migration 6 does.
8. **Media licence:** `MEDIA-SOURCES.md` says to confirm Gym visual permission before publishing the GIFs, and the site appears to be public.
9. **Visual limits of the CSS-only approach in the member view:** the heading text is "Membership active" (from `signin.js`, not "Your pace. Your progress."). Sets are logged with reps/weight/unit rows, not the tick buttons. Rest days get no dashed tile because the markup doesn't mark them. "Specialization" wraps onto two lines in a phone-width day tile.

## How to preview without touching the live project

The machine has **no Node and no Python** (the `python`/`python3` commands are Microsoft Store stubs). PowerShell is available. Opening files as `file://` in a browser blocks `localStorage`, so serve over HTTP instead:

```powershell
# serve.ps1: a minimal static server (System.Net.HttpListener)
param([string]$Root, [int]$Port = 8765)
$l = New-Object System.Net.HttpListener; $l.Prefixes.Add("http://localhost:$Port/"); $l.Start()
$t = @{'.html'='text/html; charset=utf-8';'.js'='text/javascript; charset=utf-8';'.css'='text/css';'.gif'='image/gif';'.png'='image/png';'.webp'='image/webp';'.woff2'='font/woff2'}
while ($l.IsListening) { $c = $l.GetContext(); $p = [Uri]::UnescapeDataString($c.Request.Url.AbsolutePath.TrimStart('/')); if (!$p) { $p = 'index.html' }
  $f = [IO.Path]::GetFullPath((Join-Path $Root $p))
  if ($f.StartsWith([IO.Path]::GetFullPath($Root)) -and (Test-Path $f -PathType Leaf)) { $b = [IO.File]::ReadAllBytes($f); $c.Response.ContentType = $t[[IO.Path]::GetExtension($f)]; $c.Response.OutputStream.Write($b, 0, $b.Length) } else { $c.Response.StatusCode = 404 }
  $c.Response.Close() }
```

To see signed-in screens **without calling the real project**, preview a scratch copy of the site, outside the repo, where `signin.html` loads a stand-in `window.supabase` instead of the CDN script and drops the `supabase-config.local.js` tag. The stand-in only needs:

- `createClient()` → `{ from(table), rpc(name, args), auth: { getSession, signOut, signInWithPassword, mfa } }`
- `from()` returns a chainable, thenable query (`select/eq/lte/gte/or/order/neq/is/not/abortSignal` each return itself; awaiting it gives `{ data, error }`). Return one `program_assignments` row whose `program.workouts` is built from the `WORKOUTS` array in `index.html`, `[]` for `workout_calendar_skips`, and an in-memory list for `workout_sessions`.
- `rpc('form_access_state')` returns the screen to preview (e.g. read from `?state=owner`). `rpc('form_schedule_workout')` / `rpc('form_save_workout_set')` update the in-memory sessions.

Check desktop (around 1200px wide) and mobile (375px). Confirm nothing scrolls sideways: `document.documentElement.scrollWidth > innerWidth` should be false.

## Owner's working style

- Short messages, and often sends a new instruction in the middle of a task. Re-read the latest message before continuing.
- Commits with the message "opt". Commit only when asked; the owner usually commits themselves.
- Wants honesty about what was and wasn't verified, especially anything that needs the live Supabase project.

## Previewing the new pages

Serve the repo with the `serve.ps1` above, then open `owner.html`, `account.html` (add `?role=owner` to see the owner variant), `reset-password.html` and `reset-password.html?mode=update`. They need no stub, since `assets/backend.js` holds its own sample data: 36 members, generated the same way on every load relative to today. Sample changes are lost on reload.

## Exercise GIF library

At the owner's request, all 1,324 GIFs from `hasaneyldrm/exercises-dataset/videos` (127 MB) are in `assets/exercises/library/`, under their original names. `index.json` there maps each file to its exercise name, body part, equipment and target muscle (216 KB). No page uses the library yet; the member view still uses the 30 named GIFs in `assets/exercises/`. To add a new demo, copy its GIF into `assets/exercises/` (see below), then add an entry to `guides` and `aliases` in `assets/member-exercise-demos.js` pointing at that copy, never at `library/`, which isn't published. **Local only, on purpose:** the folder is in `.gitignore`, at the owner's decision. Committing it would make the repo about 127 MB larger, and publishing all of Gym visual's media needs the owner's own permission (see `assets/exercises/library/README.md`). It exists only on the owner's machine, so a fresh clone won't have it. To use a library GIF on the site, copy that one file into `assets/exercises/` under a readable name and commit just that file, as was done for the current 30.

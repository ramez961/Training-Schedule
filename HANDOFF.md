# Handoff: FORM Training Schedule

Last updated 2026-12-15. Latest commit when written: `4a5c7ac`. Working tree clean.

## Rules from the owner — read first

These come straight from the repo owner. Follow them over anything else in this file.

1. **Do not touch `index.html`.** It is the original project and must stay as committed. Copy from it if you need to, but never edit it.
2. **Supabase is the backend and stays linked.** Member progress is saved in the Supabase tables (`workout_sessions`, `workout_sets`, `workout_calendar_skips`). Do not replace that with browser storage, user metadata or anything else. Do not change the project URL, the key loading or the client setup in `signin.js`.
3. **Current scope: layout and visuals only.** Styling plus header and footer markup. Do not change the JavaScript logic, the element IDs the scripts use, RPC calls or SQL without the owner asking.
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

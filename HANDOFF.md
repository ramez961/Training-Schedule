# Handoff: FORM Training Schedule

Last updated 2026-12-30. This replaces the 2026-12-15 version, which described pages that no longer exist. Older details are in git history.

## Rules from the owner: read first

1. **Supabase is the backend and stays linked.** Member progress lives in its tables. Don't replace it with browser storage, and don't change the project URL, key loading or client setup without being asked.
2. **`index.html`: ask before editing.** The owner's "don't touch index" rule was made when it was the original standalone checklist. It is now the member sign-in page, and the owner hasn't said whether the rule still applies. On 2026-12-30 the owner approved a menu change there: the menu links and the two buttons at the top of the checklist. Ask again for anything else. The original is in git history (`git show cbed185:index.html`).
3. **No database or Edge Function changes without a request.** Recent work was front-end only.
4. **No speculative fixes.** Change only what you can show is broken, and say what you couldn't verify.
5. **Work in the real project files**, not a separate copy.
6. The owner commits, usually as "opt". Don't commit unless asked.

## Pages

A static site on GitHub Pages (`ramez961/Training-Schedule`) with no build step.

| File | Role |
|---|---|
| `index.html` + `signin.js` + `signin.css` | Sign-in, invite setup, owner two-step verification, the member checklist and My account. `form_access_state` picks the view. Owners and coaches are sent to their dashboards unless the URL has `?schedule=mine`. |
| `owner.html` + `assets/owner.js` | Owner dashboard and member pages (`?member=<id>`): onboarding, membership, programs, photos, coach access. |
| `coach.html` + `assets/coach.js` | Coach dashboard for assigned members. |
| `reset-password.html` + `assets/reset-password.js` | Forgot-password request, and setting a new password from the emailed link. |
| `404.html` | Not-found page, with redirects from old page names. Uses absolute `/Training-Schedule/` paths. |

## Shared scripts and styles

| File | Role |
|---|---|
| `assets/backend.js` | Supabase calls for the owner, coach and member account views. `signin.js`, `workout-logging.js` and `reset-password.js` also call Supabase directly. |
| `assets/workout-logging.js` | Member checklist: calendar, sets, weights, PRs, skip and undo. |
| `assets/member-schedule-planner.js` | Skip-and-rearrange planner. |
| `assets/member-exercise-demos.js` | Exercise GIFs and form cues. |
| `assets/account.js`, `assets/progress-photos.js` | My account and progress photos. |
| `assets/coaching.js`, `assets/program-builder.js` | Program assignment, training progress, and the New program dialog. |
| `assets/ui.js` | Safe element builder, dates, money, status badges, toast, dialogs, chart. |
| `assets/supabase-config.js` | Publishable key. |
| `assets/brand.css`, `club-header.css`, `app.css` | Shared brand, header, and dashboard/account styles. |
| `assets/member-checklist.css` | Checklist styles. |
| `supabase/` | Migrations, the `add-member` Edge Function, and review notes in `README.md`. |

## Things that are easy to break

- **Stylesheet switching:** `signin.js` turns `brand.css` off and `member-checklist.css` on in the member views. My account therefore gets its form styles from the `.member-account` rules in `app.css`.
- **Never pass `null` to the browser's own `replaceChildren()`.** It prints the word "null". The `h()` helper skips empty values; `replaceChildren()` doesn't.
- **Only today's sets can be ticked.** Other days get the `session-locked` class.
- **Menus:** every page uses the same menu, for links between pages only. Staff see Dashboard, My training and Sign out; members see My training, My account and Sign out. Put actions such as New program on the page they affect, not in the menu.
- **Version tags:** when you change a script or stylesheet, update its `?v=` tag in the pages that load it. `index.html` tags were left alone under rule 2, so returning visitors may see old files there for a short time.
- **`404.html` sends old page names to the sign-in page.** `reset-password.html` is on that list, which only matters if the file is missing.

## Password reset: setup still needed in Supabase

The page is built but has not been tested with a real email. The live settings weren't visible, so check these:

1. **Authentication → URL Configuration → Redirect URLs:** add `https://ramez961.github.io/Training-Schedule/reset-password.html`.
2. **Email sending:** Supabase's built-in email service is limited and is not meant for real members. Set up custom SMTP.
3. **Test** with one member account, and with the owner account, which also asks for an authenticator code.

The link on the sign-in card is added by `signin.js`, because `index.html` was not edited.

## Open items

- See `TODO.md` for planned features and pre-launch checks.
- **GIF licence:** `MEDIA-SOURCES.md` says to confirm Gym visual's permission before publishing its media.
- **GIF library:** all 1,324 originals are in `assets/exercises/library/` on the owner's machine only (gitignored). To use one, copy it into `assets/exercises/` and point the code at the copy.

## Previewing

The machine has no Node or Python. Serve the project folder over HTTP with a small PowerShell `HttpListener` script. Signing in from a local page uses the **live** Supabase project, so any changes there are real. To check layout without live data, replace `window.FormBackend` with sample functions in the browser. Check at about 1200px and 375px wide.

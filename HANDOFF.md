# Handoff: FORM Training Schedule

Last updated 2026-12-30. This replaces the 2026-12-15 version, which described pages that no longer exist. Older details are in git history.

## Rules from the owner: read first

1. **Supabase is the backend and stays linked.** Member progress lives in its tables. Don't replace it with browser storage, and don't change the project URL, key loading or client setup without being asked.
2. **`index.html`: ask before editing.** The owner's "don't touch index" rule was made when it was the original standalone checklist. It is now the member sign-in page, and the owner hasn't said whether the rule still applies. On 2026-12-30 the owner approved the bottom tabs and the reworked member screens (Today, Progress, Account) there. Ask again for anything else. The original is in git history (`git show cbed185:index.html`).
3. **Backend work is open to Codex** for the tasks in "Backend: start here". Get the owner's yes before applying anything to the live project.
4. **No speculative fixes.** Change only what you can show is broken, and say what you couldn't verify.
5. **Work in the real project files** on `main` only. Use the Supabase connector or approved APIs for email setup. The owner requested no PC control.
6. The owner commits, usually as "opt". Don't commit unless asked.

## Pages

A static site on GitHub Pages (`ramez961/Training-Schedule`) with no build step.

| File | Role |
|---|---|
| `index.html` + `signin.js` + `signin.css` | Sign-in, invite setup, and the member tabs: Today (the checklist), Progress (`#progress`) and Account (`#my-account`). Progress and Account share one template; `data-view` on `#my-account` picks which half shows. `form_access_state` picks the view. Owners and coaches are sent to their dashboards unless the URL has `?schedule=mine`. |
| `owner.html` + `assets/owner.js` | Four tabs, chosen by the URL hash: Home (`#home`), Members (`#members`), Programs (`#programs`) and More (`#more`: My training, coaches, sign out). Member pages use `?member=<id>`. `showView()` in `owner.js` does the switching. |
| `coach.html` + `assets/coach.js` | The coach's member list, and a page per member (`?member=<id>`) with Progress, Program and Photos tabs. Program and Photos show only if the owner gave that access. |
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
| `supabase/` | Migrations, the `add-member` and `member-access` Edge Functions, email templates, and review notes in `README.md`, which is out of date about owner two-step sign-in and trainers. |

## Things that are easy to break

- **Stylesheet switching:** `signin.js` turns `brand.css` off and `member-checklist.css` on in the member views. It switches them with `media`, not `disabled`: Chrome did not reload `brand.css` after `disabled`, which left the sign-in page unstyled after signing out. Progress and Account therefore get their form styles from the `.member-account` rules in `app.css`.
- **Never pass `null` to the browser's own `replaceChildren()`.** It prints the word "null". The `h()` helper skips empty values; `replaceChildren()` doesn't.
- **Only today's sets can be ticked.** Other days get the `session-locked` class.
- **Staying signed in:** `window.formSession` in `backend.js` holds the sign-in. Members and coaches are kept in `localStorage`, so they stay signed in on that device. The owner is kept in `sessionStorage`, so closing the tab or app signs them out, because that account has only a password. Every Supabase client using `form:auth` must use `formSession.storage`.
- **App install:** `manifest.webmanifest` and the icons in `assets/` allow adding the site to a home screen, where it opens full screen. There is no service worker, so it needs a connection. Not yet tried on a real phone.
- **New day:** if the checklist is left open overnight, returning to it reloads that day's workout (`visibilitychange` in `signin.js`).
- **Tabs:** the main links are a `.tab-bar` in the header of every signed-in page, fixed to the bottom on phones. Members see Today, Progress and Account, with Sign out at the end of Account. The owner sees Home, Members, Programs and More, including on My training, where `signin.js` shows the owner links. Coaches see Members and My training, with Sign out in the header. Put actions such as New program on the page they affect, not in the tabs. Styles are in `club-header.css`.
- **Programs tab** reads `programs` and `program_exercises` directly, which the owner's existing read rules allow. It lists published programs only; there is no edit or archive function yet.
- **Edit training days** is in Account for members, and under the workout for staff, who have no Account tab.
- **Injury information** stays hidden in Account until the club publishes its notice or the member has a saved note.
- **Version tags:** when you change a script or stylesheet, update its `?v=` tag in the pages that load it.
- **`404.html` sends old page names to the sign-in page.** `reset-password.html` is on that list, which only matters if the file is missing.

## Backend: start here

The owner asked on 2026-12-30 for Codex to take over the backend. This section comes from reading the files in `supabase/`. The initial read-only review on 2026-12-30 found the following. Later changes are documented under Skip and Unskip and Setup emails and password resets.

- Every `form_*` function the site calls exists live, and none can be run without signing in.
- **The live migration history does not match the files.** The initial review found 13 live entries, starting at `member_calendar_controls`. The first five files (`20261215000100` to `20261215000500`) are not in it, and several shared names have different version numbers. Live also lists `temporarily_allow_owner_aal1_testing` and `admin_member_creation`, which have no file here. Reconcile this before running `supabase db push`, which could try to apply old files again.
- The security advisor flags `public.rls_auto_enable()`, which can be called without signing in and has no file here. Review it, and remove public access if nothing needs it.
- The advisor also notes that leaked password protection is off in Auth.



### Before changing anything

1. Compare the live migration history with `supabase/migrations/`. Git history mentions an "applied coach access migration", but the files alone can't show which migrations are live.
2. Put each change in a **new** migration file. Don't edit a file that may already be applied.
3. Test on a separate project or branch first. This project has real accounts and payments. Show the owner the change and get a clear yes before applying it to the live project.
4. Never put the service role key in the site or in git. The site uses only the publishable key.
5. Keep function names and argument names the same. The site calls them by name, so a renamed argument breaks a page. If one must change, change the site in the same piece of work.

### Decided: the owner signs in with a password only

On 2026-12-30 the owner chose to keep password-only sign-in for the owner account. **Don't turn the authenticator requirement back on unless the owner asks.**

- `20261230104208_coach_role_scope.sql` made this change: `form_private.is_owner()` checks only the owner role, and `form_access_state()` no longer returns `owner_mfa_required`.
- The owner was told the risk: if that migration is live, the password alone opens every member's details, payments, health notes and photos.
- The authenticator screens in `signin.js` are unused. `supabase/README.md` still describes the old behaviour.

### How access works

| Who | Rule |
|---|---|
| Owner | `form_private.is_owner()`: a row in `user_roles` with role `owner`. |
| Coach | `form_private.has_coach_access(member, permission)`: role `coach`, a current row in `trainer_assignments`, and a member with an active membership. Permissions are `training`, `photos` and `assign_program`. |
| Member | `form_private.has_active_membership(member)`: status `active`, started, not ended. Uses the database clock. |

- Most tables are read through `form_private.can_access_member()` or `can_manage_own_data()`. Change access there, not table by table.
- Role `trainer` was retired. `coach` replaced it, but the table is still called `trainer_assignments`.
- Public functions are `security definer` with an empty `search_path`, and check access inside. Revoke the default rights on every new function, then grant `authenticated` only what it needs.
- The `memberships` table refuses overlapping periods unless one is cancelled. End times are exclusive.
- Owner changes to memberships, roles and coach access are written to `audit_logs`.
- Published programs can't be edited. `programs.previous_version_id` is there for new versions.
- Progress photos are in the private `form-progress-photos` bucket. A photo must be registered before upload, and withdrawn before its file can be deleted.

### What the site calls

Every database function the site calls exists in the migrations. The argument names in the calls were also compared by reading.

| Used by | Functions |
|---|---|
| Sign-in and member pages | `form_access_state`, `form_my_program_status`, `form_save_my_training_days`, `form_ensure_staff_schedule`, `form_assessment_notice`, `form_submit_health_assessment`, `form_my_latest_injury_note` |
| Checklist and records | `form_update_checklist_checks`, `form_save_checklist_weight`, `form_skip_workout_today`, `form_undo_workout_skip`, `form_save_personal_record`, `form_remove_personal_record` |
| Photos | `form_register_progress_photo`, `form_withdraw_progress_photo` |
| Owner dashboard | `form_record_membership`, `form_extend_membership`, `form_set_membership_status`, `form_correct_membership_payment`, `form_members_waiting_for_program`, `form_set_coach_role`, `form_save_coaching_access` |
| Owner and coach | `form_list_coaching_members`, `form_list_coaching_programs`, `form_assign_coaching_program`, `form_publish_program` |

The Edge Function `add-member` creates a setup link for a new member. It accepts only the owner, and only allows calls from `https://ramez961.github.io`, so it won't work from a local page or a new domain until that is changed. It sends no email itself; the site calls `member-access` for that.

### Skip and Unskip, 2026-12-30

- Members, coaches and owners use the same button below the calendar in `index.html`. It switches between **Skip today** and **Unskip today**. It always targets today in the assignment's time zone, even when viewing another date. It pauses during saves and week changes.
- `assets/workout-logging.js` shows a preview before skipping. The planner rearranges upcoming workouts when possible. On a rest day or when the new schedule cannot fit, the fallback skips just today. Unskip restores the previous schedule for a skip made today.
- **Preserve workout history.** The calendar shows the skipped day in place of the saved session. Sessions, snapshots, checks and weights stay on their original dates. A scheduled, in-progress or completed session must never block either action.
- Applied `supabase/migrations/20261230160823_skip_and_undo_with_saved_sessions.sql` to live Supabase. Verified both function definitions against the migration. `form_skip_workout_today` and `form_undo_workout_skip` retain account checks. Authenticated callers have execute permission and anonymous callers do not. Do not reapply this migration.
- Six simulated skip/unskip checks passed covering an ordinary training day, rest day, final program day and the three saved session states. **Still to verify on the hosted site** with a test account: check a set, skip, reload, unskip, reload and confirm the original checks and weights return. No live member workout was changed during testing.

### Work to do, in order

1. **Email delivery** is blocked. Confirm a sending domain and configure SMTP as described below.
2. **Access tests** on a test project, by calling the API directly and not only through the pages:
   - an expired member and a suspended member, each with a session that is still open
   - a coach with an assigned member and an unassigned one, then after access is removed
   - one member trying to read another member's profile, workouts, health notes and photos
   - a member trying to change roles or memberships
3. **Full member test:** Account creation and sign-in via a copied link worked. With test data, verify payment, program assignment, saved sets after reload and **Correct** on the payment.
4. **Injury form:** it stays off until `form_private.current_assessment_notice()` returns approved text. The owner must supply the wording. Add it with a version in a new migration.
5. **Body measurements:** the `measurements` table already has weight, body fat, chest, waist, hips, arms and thighs, with member read and write rules. This looks like site work only. Coaches can't see measurements.
6. **Editing a program:** add a function that publishes a new version linked by `previous_version_id`, and decide how members on the old version move over. `form_assign_coaching_program` already ends the old assignment and keeps past workouts, but refuses a start date that clashes with existing workouts.
7. **Later:** `equipment`, `exercise_equipment`, `nutrition_logs` and `water_logs` exist but have no pages.

## Setup emails and password resets

- **Add member** calls `add-member` (creates the account, unchanged), then `member-access` with `send: "email"`. If the email fails, the member still exists and the owner can resend or copy a link.
- **`member-access`** (deployed 2026-12-30) is owner-only. It emails a member a link, or returns a one-time token for the owner to share (`send: "link"`). Unconfirmed accounts get an invite, others a password reset. It refuses the owner account and writes to `audit_logs`. The buttons are on a member's Profile tab.
- **`reset-password.html`** handles every link as `#token_hash=...&type=invite|recovery`. The token is used only when the form is submitted, so mail scanners can't use it up. It still accepts Supabase's default links, and `signin.js` forwards any that land on the sign-in page. Old `#invite=` links also still work.

### Live onboarding check, 2026-12-30

- The owner approved a fresh start for one member. The old login, profile, membership, assignment and five training days were removed. Two membership audit entries remain. The owner re-added the member through **Members > Add member**. Keep the new account.
- Both invitation attempts failed before delivery. Supabase Auth and Edge Function logs showed HTTP 429 (`over_email_send_rate_limit`). The audit entry is written before sending, so it proves only an attempt. Check Auth logs for `/invite` and function logs for `Password email failed`.
- **Working fallback** — open the member's Profile, choose **Copy link instead** and share privately with that member. The account was confirmed and a password sign-in succeeded after a link was generated. A failed email does not require another account.
- The owner reported saving the Site URL `https://ramez961.github.io/Training-Schedule/` and allowed redirect `https://ramez961.github.io/Training-Schedule/reset-password.html`. The deployed function requests that redirect and the page returned HTTP 200. The live Auth settings and the destination of a delivered email still need verification.

### Next steps for email delivery

1. Ask whether the club controls a sending domain and its DNS. [Resend](https://resend.com/docs/send-with-supabase-smtp) was discussed but has not been connected. Its [free transactional quota](https://resend.com/docs/knowledge-base/account-quotas-and-limits) was 100 emails per day and 3,000 per month at review.
2. With owner approval, verify the domain and configure [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) in Supabase Authentication > Emails. Use FORM Athletic Club and an address on the verified domain. Review Auth rate limits separately. The built-in sender restricts recipients to project team members. The current connector cannot edit Auth settings. Use the dashboard manually or an authorized Management API connection. Keep secrets out of chat, frontend files and git.
3. Check the live Invite user and Reset password templates against `supabase/email-templates/invite.html` and `recovery.html`. Their presence in git does not confirm installation.
4. With an approved test inbox outside the project team, verify receipt, the hosted FORM destination, password setup, sign-in and password recovery. Check the inbox and logs before marking delivery fixed.

## Open items

- See `TODO.md` for planned features and pre-launch checks.
- **GIF licence:** `MEDIA-SOURCES.md` says to confirm Gym visual's permission before publishing its media.
- **GIF library:** all 1,324 originals are in `assets/exercises/library/` on the owner's machine only (gitignored). To use one, copy it into `assets/exercises/` and point the code at the copy.

## Android test app

`android/` is a small app that shows the live site full screen; it has no features or data of its own. It opens outside links in the phone's browser, supports choosing or taking progress photos, and shows a "Can't connect" screen offline. `android/build.ps1` builds it with JDK 17 and Android build-tools and platform 35 (no Gradle). The APK (`android/build/`) and its test key (`android/signing/`) are gitignored; keep the key so new test builds install over old ones. Site changes show up without a new APK. On 2026-12-30 it installed in the MEmu emulator (Android 9) and showed the sign-in page; signing in, photos and a real phone are untested. Screenshots of MEmu come out blank even when the app shows. Also, a Play Store release needs its own key and package name.

## Previewing

The machine has no Node or Python. Serve the project folder over HTTP with a small PowerShell `HttpListener` script. Signing in from a local page uses the **live** Supabase project, so any changes there are real. To check layout without live data, replace `window.FormBackend` with sample functions in the browser. Check at about 1200px and 375px wide.

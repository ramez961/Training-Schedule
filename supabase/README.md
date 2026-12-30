# FORM database migration review

Review the migrations in filename order. Confirm the live project’s migration history before applying pending migrations.

| Migration | Review focus |
|---|---|
| 01 Accounts and memberships | Owner access with MFA, manual payment recording, expiration, renewals, free extensions, and administrator audit history |
| 02 Catalog and programs | Equipment availability, published program versions, member assignments, and preferred training days |
| 03 Workouts and history | Dated sessions, immutable prescriptions, editable recorded sets, and append-only change logs |
| 04 Private progress | Owner-only health answers, consent, measurements, four photo views, food, water, and private photo policies |
| 05 Trainer access | Explicit grants, revocation, and a first-and-last-name lookup for assigned members. Trainers have no access to health assessments or consent records. |
| 06 Member calendar controls | Per-assignment skip plans, undo, and checked sets |
| 07 Member checklist | Published five-day routine, automatic standard assignment, saved exercise weights, and checklist controls |
| 08 Private progress-photo downloads | Authenticated metadata and object reads through the same per-photo access policy |
| 09 Staff coaching | Assigned-member trainer dashboard, explicit photo and program permissions, and atomic program changes |
| 10 Member account records | Personal lift records and private readback of the member’s own injury note |

## Membership behavior

- A paid activation or renewal creates a period with its own payment amount, currency, date, and method. An early renewal starts at the first available time, normally the current period's end. The end time is exclusive.
- The owner can choose any finite end timestamp later than the start. FORM imposes no maximum term.
- A free extension changes only the period's end among its business fields. The existing payment is preserved. The audit stores the old and new values, the acting owner, and the optional note. A conflicting future membership period blocks the extension.
- Expiration comes from the database's current time. The app can call the minimal access-state function while signed in to show the renewal screen. Membership rules also apply to direct API and photo requests.

## Coaching and account rollout

- The owner grants the Coach role and assigns access member by member from Manage coaches. Progress photos and program assignment require separate permission. Health assessments, memberships and roles stay owner-only.
- A program change starts on the selected date and preserves previous workout sessions and schedule adjustments. The standard five-day routine stays the automatic default for members without an assignment.
- Verify the coach roster with an assigned and an unassigned account. Check that removing an assignment also removes access to the assigned member’s progress photos and programs.

## Review before deployment

- Check the project's database and Storage against an empty test project before enabling real accounts. Confirm that the Storage operation-aware helpers are present and retain the explicit anonymous and authenticated grants in these drafts.
- Create the first owner through a trusted administrative bootstrap after the schema review. The drafts contain no owner account, credentials, or project identifier. Verify the owner's sign-in and MFA before enabling member access. Disable public sign-up if using invitation-only onboarding.
- Approve the member-facing assessment notice and provision its version in a follow-up migration. The account page enables injury submissions only when the approved notice is returned. Injury notes remain visible only to the member and the owner.
- Upload photos using a registered path and the member's authenticated session. To remove a photo, withdraw it first, then remove the object through the Storage API. Retry object deletion if the second step fails. The bucket limits image type and size. The upload flow still needs image validation and location metadata removal before using member photos.
- Apply pending calendar and checklist migrations before deploying the signed-in checklist. The checklist migration also seeds the published five-day routine. An active member without a current program receives that routine until a coach assignment starts.
- Test skip and undo as one member, then sign in as a different member and check that their calendar, checks, and weights are independent.
- Test direct API access as the owner with and without MFA, two active members, an expired member with an existing session, and an assigned trainer before and after revocation. Include attempts to change roles, read another member's records, read assessment answers after a submission, issue signed photo URLs, and upload across member folders.
- Verify that a trainer with training-view permission can look up only the first and last name of an active assigned member through the name lookup. Direct profile reads must return no row for the trainer. The lookup must return no row for unassigned or expired members and after revocation.
- Test one paid renewal, one free extension, an overlapping extension, and a long membership term. Check that expiry denies both coaching and photo requests and that correcting a workout preserves its prescription snapshot and creates an audit entry.

Static review alone cannot verify that a migration applies successfully or that the database and Storage policies behave as designed.

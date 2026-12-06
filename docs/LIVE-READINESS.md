# ST4FF — LIVE readiness and release gates

Updated: 2026-12-05  
Owner: Matt  
Audit: Taktak — ChatGPT

## Verified repository state

- Repository: `takatakca/ST4FF`, default branch `main`.
- Main's latest observed commit: `6a8dc276fc67bb035a366210fc97c598d260371e` (2026-11-07).
- PRs #1, #3 and #4 are merged; no open PR was found during this audit.
- Issue #2 is closed as `not_planned`. Its comments explicitly state that no ST4FF deployment or live merchant/provider acceptance was verified. Do not treat closure as release acceptance.
- Clover production App ID: `E0BGTY752BZYE`; repository config and README still report portal status `draft`.

## Feature truth — do not overstate

Verified in source:
- Employees and roles are read from Clover.
- Actual Clover shifts are read and used as the attendance source of truth.
- Hourly wages are entered and stored in ST4FF.
- Weekly hours, shift overrides, open-shift flags, labour cost and a read-only sales comparison are calculated.
- Basic planned shifts can be saved and compared with actual shifts (Premium).
- Merchant role and feature-tier gates are present.

Not implemented or not evidenced as live:
- A standalone clock-in/clock-out workflow on Clover devices or the web.
- Break tracking, automatic clock-out, early-punch prevention, shift reminders, shift swaps, schedule templates and schedule publication.
- Team messaging, announcements, read receipts, hiring/onboarding and payroll export.
- VIP overtime rules and employee-event alerts.
- A live Clover merchant acceptance run, a live webhook acceptance run, or a production deployment.

Do not submit marketplace copy or a demo that presents unimplemented functions as available.

## Clover permission correction

The deployed code path currently reads employees/shifts and payments; it does not write employee records to Clover. The earlier `Employees R/W` declaration was broader than the implementation and conflicts with the minimum-permission direction in the Clover master script.

This branch aligns the repository declaration to read-only:
- Employees R
- Merchant R
- Orders R
- Payments R

This is a repository/documentation correction only. It does not change the Clover Developer Dashboard. The actual production permission selection must be inspected and verified by Matt in the portal before submission. Retain only permissions justified by the final source and Clover review.

## Release blockers — owner/provider actions

1. **Coolify:** no ST4FF production resource or deployment was verified in the last recorded audit. Confirm the resource, Dockerfile build, public domain, runtime variables and attached PostgreSQL 16 service. Do not put secret values in GitHub or chat.
2. **Public origin:** proposed `https://st4ff.on2go.ca` is not verified live. `/api/health` must report `ok: true`, `storageMode: postgres`, and `missing: []`; verify HTTPS and the canonical origin.
3. **Clover Developer Dashboard:** verify the Production app, Canada, app type, minimum permissions, OAuth callback, webhook URL and events E/O/A. Do not paste verification codes or secrets into GitHub.
4. **Database:** confirm PostgreSQL is the active production storage mode; memory fallback is not acceptable for LIVE.
5. **Merchant acceptance:** install only on an explicitly approved merchant, complete OAuth, verify the correct merchant identity and confirm employee/shift/payment reads and webhook receipt. Do not write to the protected read-only merchant `RNVTBYMCKXEJ1`.
6. **Privacy/legal:** the FR/EN policies are drafts. They describe data categories and functions that are not all implemented (punches, contacts, messages, health screening, hiring, retention periods). Reconcile each statement with actual data flows, finalize the legal entity and retention schedule, and obtain Matt's approval before publishing.
7. **Clover listing:** app type, permission summary, app-specific legal URLs, current screenshots, functional demo video, pricing plans and final submission remain unverified. Do not click Submit App without Matt's explicit per-item approval.

## Verification boundary

No live merchant, Clover portal, production database, payroll, email or billing operation was performed in this audit. The public site could not be verified from the available web access. Local test execution was unavailable because this environment could not resolve github.com to clone the repository. Existing historical CI/local results are not a substitute for current production acceptance.

## Next sequence

1. Owner verifies Coolify and Clover portal state.
2. Resolve actual portal permissions to the least-privilege read-only set.
3. Implement and test the attendance/scheduling features that are explicitly included in the final product scope.
4. Reconcile privacy policy and legal URLs against the implemented data flows.
5. Complete a controlled live merchant acceptance with Matt's per-item approval.
6. Prepare the final Clover listing package and request approval before submission.

— Taktak

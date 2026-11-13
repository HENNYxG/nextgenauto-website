# Resend template migration

Status: all 16 templates are published in the carsnextgen Resend account.
The release configuration selects `RESEND_TEMPLATE_MODE=hosted`; local
`.env.example` retains inline mode for development. Production deployment
verification is recorded below after the release completes.

## Phase one

The offline exporter (`node scripts/export-resend-templates.mjs`) produces 16
definitions: customer receipt, team notification, acceptance, rejection and
airport pickup in English/Spanish/Dutch, plus the existing English contact
notification. It never calls an email API or sends customer mail.

The templates were imported through the Resend dashboard, with required subject
variables configured separately. `server/resendTemplateRegistry.mjs` maps each
internal catalog key to its published UUID. The dashboard-generated aliases
differ from those internal keys; production deliberately uses UUIDs, so
renaming a template does not break sends. The pre-existing Car Rental Pickup
draft was not changed. Publishing alone does not switch the website.

The Worker continues validating recipients, supplying booking values, selecting
language, using existing sender/reply-to configuration, retrying transient
errors, and supplying idempotency keys. Hosted requests use `template` instead
of `html`/`text`/`subject`, so the published subject is editable in Resend.

Variable-length booking tables retain the current renderer and localization.
They are passed as adjacent HTML chunks below Resend's 2,000-character variable
limit. Chunks preserve whole tags, escaped entities and Unicode characters;
never split tags or entities because the visual editor wraps variables in markup. There are at most 50 variables per template. Resend owns the surrounding
prose/layout; the calculated detail tables remain application-generated. Resend test-address deliveries verified subject/body substitutions, pickup
links and table substitution across intact tag boundaries. An intentionally
broken-tag test exposed corruption and led to the boundary-safe splitter.
No tests were sent to customers. Local round-trip tests additionally cover all
15 booking/language combinations and the contact notification.

The public logos and existing R2 pickup photo retain their URLs. No new bucket
or image upload is required.

## Scheduling compatibility

The delivery target remains two calendar days before pickup, 08:00 Aruba. New
reminders record `contentMode: hosted` when created in hosted mode. More than
30 days out they remain queued in D1; the existing daily Worker cron promotes
them into Resend's scheduling window. No per-booking cron is created.

Pre-migration jobs without a content mode keep inline rendering, including
queue promotion and explicit language changes. Already scheduled emails and
their provider IDs are not migrated, cancelled or recreated by deployment.
Explicit rescheduling uses the currently configured mode. Cancellation keeps
the existing behavior. Do not bulk rewrite booking state during migration.

Rollback for new jobs: set `RESEND_TEMPLATE_MODE=inline` or remove it. Keep
published templates available for previously created hosted queue entries.
Do not delete aliases or cancel scheduled emails as part of rollback.

## Release gates

1. Check all aliases, required variables, sender/reply-to and published status.
2. Inspect previews, HTML substitution, languages, images, links and mobile
   layout. Use synthetic data and Resend test recipients for any delivery test.
3. Verify template publish behavior for a scheduled test email before making
   promises about whether later template edits affect scheduled content.
4. Run the tests and production build. Verify the production baseline and
   preserve unrelated working-tree changes before creating a release.
5. Enable hosted mode only with all 16 definitions available; deploy using the
   project's existing production workflow. Check production configuration and
   logs without triggering real customer emails merely as a test.

## Later phase: one combined Send Now action

Keep the existing Schedule action. Add Send Pickup Email Now when the normal
reminder target is strictly more than the configurable threshold (default 7
days) in the future. Enforce eligibility and threshold server-side too.

One click ensures a future reminder exists and sends an additional copy now.
Preserve an existing queued/scheduled reminder; do not cancel and recreate it.
Display a combined label such as "Sent now · Scheduled for [date]" (or "Queued
for [date]" beyond the provider window), but keep each delivery's provider ID,
idempotency key, persisted outcome and retry state independent. Two external
operations cannot be assumed atomic. A partial failure must be visible and
retry only the unfinished operation. No booking lifecycle status is added.

Current Schedule eligibility: confirmed airport-shuttle reservations; the
button is hidden while queued/scheduled or after the reminder is marked sent.
Acceptance alone does not schedule pickup instructions.

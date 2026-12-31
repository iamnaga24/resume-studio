# Resume Studio

Original mobile-first resume and application tool for final-year students and freshers. Working name only. This is a full-stack source implementation candidate, **not a deployed or verified production build**.

Read [PROJECT_SPEC.md](docs/PROJECT_SPEC.md) for full product requirements, design decisions, data model, backend, threat model, costs, operations and release evidence. Read [RELEASE_SIGNOFF.md](docs/RELEASE_SIGNOFF.md) before going live. Original requirements are included in docs/ORIGINAL_BRIEF.md.

## Try locally

Prerequisites: Node.js 22+, npm, a Supabase project (local CLI/Docker or staging cloud), optional external service test credentials. Do not enter live credentials in source. An unauthenticated landing page displays without external configuration. SMS is disabled by default until the provider, confirmation and CAPTCHA controls are configured. No OTP provider has been purchased.

```sh
npm install
cp .env.example .env.local
npm test
npm run typecheck
npm run build
npm run dev
```

Open http://localhost:3000. On first successful dependency installation, review advisories, commit the generated package-lock.json, change CI install to npm ci, then reproduce builds with npm ci. Package ranges are deliberate development inputs pending a verified lock.

### Supabase setup
Apply both supabase/migrations/202612280001_init.sql and supabase/migrations/202612280002_one_student.sql in that order in a **disposable/staging** Supabase project using the Supabase CLI or SQL editor. Never paste a test script into production. Run supabase/tests/invariants.sql and supabase/tests/student_guardrails.sql only locally/disposably; transaction rolls back test data. Add two test accounts and verify no cross-user data access.
- Project URL + anon key are public configuration; service-role key is SECRET.
- Enable phone sign-in and phone confirmations, configure an SMS provider suitable for India, configure Supabase Auth SMS rate limits and provider spend/geo limits. Verify Indian SMS/DLT compliance with the chosen provider. Configure Cloudflare Turnstile in Supabase with its secret and set NEXT_PUBLIC_TURNSTILE_SITE_KEY in the app; then set PHONE_OTP_ENABLED=true only in tested environments.
- Optional Google linking: enable Google OAuth and manual identity linking in Supabase, allowlist the exact /auth/callback URL, set GOOGLE_LINK_ENABLED=true after testing. Students must enroll using OTP, then link Google in Account settings. Google-only users cannot activate the product. Never try to merge identities automatically.
- One verified phone = one active student account; one active session enforced in Postgres. Master profile locks on explicit confirmation. No browser-supplied identity or arbitrary PDF/Word body is accepted. See the project specification for corrections, limitations and migration notes.
- Set APP_ORIGIN to exact scheme/host; use a separate config per environment. Keep off public launch until privacy, billing, rate limits and support are approved.

### Anthropic
Set ANTHROPIC_API_KEY and configured model with actual rates. In test, keep daily budget small and use redacted student examples. The API requests evidence IDs, and the server only outputs provided facts. No subscription replaces API billing.

### Razorpay
Use test keys first. Set webhook secret independently. Set callback webhook to /api/razorpay/webhook, subscribe to payment.captured and refund.processed, automatic capture if your account supports it. The pack table is checkout truth, not client input. Reconcile dashboard and DB. Do not use live keys until sign-off.

### Reminders and admin
Set verified REMINDER_FROM and RESEND_API_KEY if email reminders are desired. Set random CRON_SECRET (32+ random bytes; Vercel attaches it to scheduled requests). Cron is hourly; on local staging invoke with curl using environment secret, never print or log it. Admin allowlist contains verified Supabase auth UUID(s), not email or user metadata.

### Deploy
Follow the product spec and release signoff. Build staging, verify migrations, use appropriate Vercel commercial plan, secure env configuration, alerts, backups and restore drill. No business cloud resources were created in this task.

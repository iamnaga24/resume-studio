# Production launch sign-off

Release candidate 0.2.0. Every box is required unless explicitly documented as not applicable. Do not tell students this is live until these gates pass.

## Completed within this implementation session
- [x] Product source, folder structure, SQL migration, example environment and documentation written.
- [x] Sixteen pure Node tests passed.
- [x] No real secrets, live payment keys or cloud resources provisioned.
- [x] Implementation uses original branding and avoids copying competitor interface.

## Build and dependencies
- [ ] npm install succeeds; lockfile reviewed and committed, npm ci reproducible.
- [ ] npm run typecheck, npm test, npm run build pass; CI green.
- [ ] Dependency audit and high-severity advisories addressed; verify supported packages and patched framework.
- [ ] Inspect real Next browser render at mobile and desktop widths; keyboard and screen-reader checks.

## Database and auth
- [ ] Fresh staging migration runs without SQL errors; local invariants.sql passes.
- [ ] RLS test with two users and anonymous role, direct REST and app routes; no cross-account data.
- [ ] OTP SMS login, wrong/expired/replayed OTP, Turnstile on direct Auth requests, phone confirmations, resend throttling and provider budget; optional linked Google OAuth with same user ID, logout, refresh, expired/revoked session, callback tamper and CSRF.
- [ ] Run both migrations and student_guardrails.sql in staging; test concurrent second login, stale JWT/RLS, same-name email/education swap, direct profile update and export payload manipulation.
- [ ] Confirm founder-reviewed profile correction and lost-number recovery process; no arbitrary unlock.
- [ ] Check preview watermark and print deterrent; explain website screenshots cannot be blocked.
- [ ] Configure bot protection and endpoint rate limits, including import and checkout.
- [ ] Test account deletion, pending orders, retention, backups, restore.

## Payments and credits
- [ ] Razorpay test order creation, actual test-mode checkout, capture, webhook retries and payment confirmation.
- [ ] Mismatched amount/currency/order/signature never grants credits; duplicate events and callbacks exactly once.
- [ ] Parallel reserve calls with one remaining credit: at most one succeeds; daily budget does not overrun authorized cap.
- [ ] Failed, timeout and stale generation releases exactly once; replay success does not charge twice.
- [ ] Expiry across trial/multiple packs; refund processed, partial refund, out-of-order capture/refund, orphan reconciliation.
- [ ] Real settlement reconciliation and support/refund procedure documented, KYC/tax approval.

## Product quality
- [ ] At least 20–30 consented/redacted real student resumes; no fabricated facts; useful relevance, including no experience case.
- [ ] Job description prompt injection, weird input, empty evidence, output parsing errors; no model instruction execution.
- [ ] PDF and Word open, text selection, extraction, pagination, readability; test regional characters, offer Word when PDF unsupported.
- [ ] PDF/DOCX import malformed/oversized/encrypted/scanned cases; security review.
- [ ] Low-end Android over slow network; time, p95, usage and errors measured.
- [ ] Email reminders, idempotency, stale recovery cron and opt-out workflow.

## Operations
- [ ] Business identity, legal terms, privacy, refund and support contact reviewed; CA checks taxation.
- [ ] Domain and distinct name approved; accessibility and commercial vendor plans verified.
- [ ] Environment secrets, production vs staging isolation, key rotation, account-level AI spend caps, logs PII scrubbing.
- [ ] CSP validated and enforced; independent security review/penetration test.
- [ ] Error/spend/failed-payment alerts; incident response and backup restore drill.
- [ ] Founder approves production release and pilot budget.

**Current blocker:** the workspace could not reach npm registry within timeout. Live credentials, cloud setup and all integration gates remain outstanding. Never describe the release as error-free.

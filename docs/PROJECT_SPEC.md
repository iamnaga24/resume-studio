# Resume Studio: product and engineering specification

**Revision:** 0.2.0 · 28 December 2026
**Status:** Implementation candidate. Not independently build-tested, security-audited or approved for production.
**Owner:** Founder (working product name pending approval)
**Target:** A mobile-first, student-focused prepaid resume tool for India. ₹30,000/month pre-personal-tax business profit is the business goal, not a guaranteed outcome.

## 1. Product requirements

Primary customer: tier-2/3 final-year students and freshers, often without a resume or a laptop. Primary job: produce a truthful job-specific resume quickly and export it.

| Feature | Implementation in this repository |
|---|---|
| Authentication | India mobile SMS OTP primary through Supabase Auth; Turnstile, verified E.164 binding, session ID activation, optional linked Google OAuth, logout |
| Intake | Manual structured fields; text extraction from PDF and DOCX (2 MB, 8 PDF pages); review/import to Other; no original file retention |
| Job tailoring | Paste job description; Anthropic selects and orders supplied evidence IDs only; deterministic rendering |
| Resume preview/edit | Locked identity/evidence preview with selection controls; original generation history; server validates selections on download. Masked account-linked preview watermark; browser print deterrent. |
| Export | Text-based PDF and editable DOCX; PDF supports standard Latin/WinAnsi font only; DOCX supports Unicode |
| Credits | Trial once per verified mobile account, 7 days; three configured prepaid packs; earliest expiry first, append-only ledger, reservation, release on failure |
| Checkout | Server creates Razorpay INR orders using database price; callback HMAC + authoritative capture status; signed webhook + atomic fulfillment; refund review/revocation |
| Tracker | Create/update/delete applications, role, company, status, optional follow-up date and notes; email reminder via scheduled route |
| Account deletion | Explicit typed confirmation, recent pending payment guard, cascade profile/history/tracker/credits; payment accounting record detached |
| Admin | Owner allowlist, aggregate counts, current-day generation cost and spend authorization, refund review counts |
| Policies | Terms/privacy/refunds draft pages. Founder must configure legal identity, support address and approve actual terms before sales. |
| Cost and error controls | Daily global AI authorization, request length limits, user daily cap, bounded model timeout, safe errors, recovery cron |

Excluded: scraped jobs, browser automation, auto-applications, native phone app, gift cards, referral automation, LinkedIn review, interview preparation, employer partnerships, subscriptions, unlimited generations. SMS OTP is the primary enrollment path. Google is optional only after linking to the verified mobile account. Live SMS requires provider, phone confirmations, Turnstile, rate limits and cost controls. Neither user data nor applicant outcomes should be exaggerated.

### User acceptance

A new student must be able to sign in with verified mobile OTP, either fill fields or import a text resume, explicitly confirm and lock their own profile, paste a job, approve data processing, generate one free resume, inspect and select grounded evidence, download PDF and DOCX. A returning student sees own history, credits and tracker only. At zero balance, choose a pack and pay through Razorpay. Credits are appended exactly once after confirmed capture. Failed AI calls must release the reservation. Payment failures never grant credits. Keep the product mobile-focused, with plain English and keyboard access. The generation/first-output target is under approximately 30 seconds; measure rather than advertise until verified.

### Decisions pending founder approval
Distinct brand/domain, final pack prices, model after quality benchmark, SMS provider/compliance and additional languages, commercial vendor accounts, business/tax registrations, terms, support workflow, deployment environment, pilot criteria.

## 2. Architecture and design decisions (ADRs)

The stack follows the brief except plain responsive CSS instead of Tailwind (reduces dependencies and shipping complexity) and transient upload parsing rather than persistent storage (privacy). Add Tailwind or a private bucket later if needed, not for its own sake.

| Layer | Choice | Why / trade-offs |
|---|---|---|
| Web and API | Next.js App Router + TypeScript | One codebase for frontend and server, typed interface, straightforward deploy. No separate microservices or Kubernetes at pilot scale. Version lock required before launch. |
| Cloud hosting | Vercel Pro (planned, not purchased) | Managed HTTPS, serverless functions, cron, logs, Git previews, cost controls. Commercial workload requires appropriate plan. Functions have time/memory/body limits; benchmark import/export. Vercel is replaceable by another Node host. |
| DB | Supabase managed PostgreSQL | Relational constraints, transactions, joins, indexes and row-level security are appropriate for financial-like credits. Managed backup/restore and connection pooling options. Postgres avoids an unnecessary NoSQL consistency problem. Start with a production tier appropriate to data risk; choose region after provider verification. |
| Auth | Supabase Auth SMS OTP + optional linked Google OAuth/PKCE | Avoid storing or hashing passwords ourselves. Verify current user and session claim server-side; unique confirmed mobile and active session prevent account swapping through the product. User JWT/RLS protects data. One trusted auth layer, OAuth allowlisted redirect, no custom session cookie or localStorage token for privileged operations. |
| Privileged backend | Next route handlers + service-only database functions | All money/credit operations isolated from browser writes. Service key stays server-side, never in bundled client files. Validate user on every sensitive route; cross-origin mutation guard. |
| Resume AI | Anthropic Messages API, configurable model | One cheap model call; no hidden agent, tool or arbitrary code execution. JD is untrusted. Instead of having AI invent bullet wording, require source evidence IDs and assemble deterministic output. This is intentionally extractive in v1; free-form rewrite requires evaluated fact-grounded validation before release. |
| PDF/DOCX | pdf-lib and docx | Text-selectable basic layouts with no headless browser dependency. English/Latin PDF limitation; alternate Word output for Unicode. Test ATS extraction and device output. |
| Import | Mammoth raw text + PDF.js text extraction | No rendering arbitrary HTML; file cap, magic bytes, archive expansion checks, page limit; never save uploaded originals. Scans/images do not work without OCR; short form is fallback. |
| Payments | Razorpay Standard Checkout, Orders and signed webhooks | UPI and domestic checkout handled by provider, no card handling by our app. Database snapshot of amount/credits/expiry prevents price modification and later pack edits changing existing purchases. |
| Email | Resend, follow-up reminders | Managed transactional email. Use verified domain, idempotency key and slow bounded dispatch; disable reminders until configured. |
| Monitoring | DB aggregate admin view, sanitized platform logs initially | No student resume in analytics. Add Sentry/PostHog only after policy review, PII scrubbing and founder approval. Production alerting and invoice reconciliation required before launch. |
| Styling | Mobile-first CSS; minimal client JS | Fast, accessible and easy to maintain for a solo founder. Original visual identity, not MyHireAssist or career-ops branding. |

### Runtime diagram

```mermaid
flowchart LR
 U[Student mobile browser] --> W[Next.js web and routes]
 W --> A[Supabase Auth: SMS OTP / linked Google]
 W --> P[Postgres RLS]
 W --> F[Service-only transactional RPCs]
 F --> P
 W --> M[Anthropic API: evidence ranking]
 W --> R[Razorpay Orders]
 R --> U
 R --> H[Verified webhook]
 H --> F
 C[Authenticated cron] --> F
 C --> E[Resend reminders]
 W --> D[PDF / DOCX bytes]
```

One application, one database, one auth domain. Scale vertically through managed services first, monitor 95th percentile latency and limits, then add queue workers or separate export services only when needed. No dependency on upstream CLI or local file paths. User-associated rows use indexed IDs; user data isolation is enforced in PostgreSQL as well as browser routes.

## 3. Database schema and ownership

All eleven public tables across the two migrations have RLS enabled. Anonymous roles have no table privileges. Authenticated roles can read active packs and their own records; only applications permit direct owner writes; profile is server-locked, and owner read policies require current active session; no browser can mutate payments/credits/generations or invoke privileged RPCs.

| Table | Data / invariant |
|---|---|
| student_accounts | unique verified India mobile, active verified session UUID, profile lock timestamp; service-only writes |
| profiles | user_id primary key, immutable structured JSON after confirmation, owner-only reads on active session |
| packs | server pricing in integer INR paise, count, validity, active state |
| payments | unique provider order/payment, immutable purchase snapshot, status; user ID nullable on account deletion for bookkeeping |
| credit_grants | one trial per account (partial unique index), one grant per captured payment; expiry |
| credit_ledger | append-only signed deltas, reservation/release uniqueness, reason, generation reference |
| generations | user, request idempotency key, grant, reserved/complete/failed, JSON resume, model/token/cost, timestamps |
| daily_budget | UTC day row and conservative authorized AI spending in integer paise |
| applications | owner, company/role, status, follow-up, reminder timestamp, notes |
| webhook_events | unique event ID, type, timestamp, no raw payment body |
| events_log | sanitized event type/time, reserved for diagnostics; generation status is current error counter |

Foreign keys cascade user content. Payment records retain no direct user ID after delete; independent provider records are governed by provider retention and accounting obligations. No public upload bucket. If persistent files are added, use private storage, per-user object prefix, RLS and signed short-lived URLs, quarantine and validated parsing.

### Credit transaction

1. Verified mobile and active session checked, one master profile explicitly locked, trial grant ensured transactionally.
2. Database acquires per-user advisory lock; reads prior request key, enforces ten attempts in rolling 24h and finds earliest unexpired grant with positive balance.
3. Lock global UTC day budget row, check and authorize attempt ceiling, insert reserved generation and -1 ledger entry atomically.
4. AI call runs outside transaction. Server validates exact IDs and builds output from source evidence.
5. Successful generation is finalized; reservation becomes the used credit. Failed generation receives exactly one +1 release. A signed cron endpoint releases stale reservations after ten minutes; hourly cron may cause recovery wait of approximately an hour. Never automatically retry a billable model call.
6. For refunds, suspend the relevant credit grant, reverse unspent credits and mark refund review/refunded. Partial/used-credit refunds need manual reconciliation. No new credits issue from checkout callback alone unless gateway reports captured.

Global spend budget is an **authorization estimate**, not a mathematical guarantee of provider invoice cap. Configure exact model rates, token bounds, account provider spend limits and alerting. In case of timeout, conservatively keep the budget authorization consumed. Compare invoice to usage. Fraud/abuse: one free trial per verified account, not per human; account farming is possible. Add WAF/bot protection, abuse alerts and IP/device risk controls after privacy review, before broad promotion.

## 4. API contract

Every /api/account route checks verified mobile and active server session and returns no-store JSON unless exporting a file. Mutating requests must come from APP_ORIGIN. Public webhook validates raw-body HMAC, and cron requires a bearer secret. IDs are scoped to user ownership. Error responses do not expose sensitive exception details.

| Method / route | Request / purpose |
|---|---|
| POST /auth/otp/send | Normalized Indian mobile and Turnstile token; request SMS code |
| POST /auth/otp/verify | Six-digit code, verify provider session and activate student session |
| POST /auth/link-google | Optional link Google OAuth to an already verified student account |
| POST /auth/login | Linked Google sign-in only; unlinked Google cannot activate product |
| GET /auth/callback | Exchange OAuth code, redirect to fixed workspace |
| POST /auth/logout | Sign out |
| GET /api/account/state | Profile, balance, active packs, history, tracker and payment summary |
| POST /api/account/profile | {profile,confirmed:true}; atomic master profile lock with server-bound phone |
| POST /api/account/import | Multipart PDF/DOCX file |
| POST /api/account/generate | {jd,key} with UUID idempotency key |
| POST /api/account/export | {id,format,selection}; server-owned completed generation, locked identity and validated evidence → PDF or DOCX |
| POST /api/account/applications | {id?,application} create/update |
| DELETE /api/account/applications | {id} owner-scoped deletion |
| POST /api/account/checkout | {pack} → order ID, amount, currency, public checkout key |
| PUT /api/account/checkout | Verified Razorpay callback and authoritative status |
| POST /api/razorpay/webhook | Signed payment.captured/refund.processed events |
| POST /api/account/delete | {confirm:"DELETE MY ACCOUNT"} |
| GET /api/cron | Bearer secret; stale reservation recovery and email dispatch |
| GET /admin | Server-only allowlisted owner; aggregate metrics |

## 5. Threat model and safeguards

| Threat | Applied control | Release requirement |
|---|---|---|
| Cross-account disclosure | RLS, ownership, verified cookie auth, no-store private data | Test two real users via API + direct REST; inspect storage/auth policies |
| Forged payment/price | Server-side price, provider order, timing-safe HMAC and confirmed captured amount/currency | Razorpay test mode end-to-end incl. forged signature/order and concurrency |
| Duplicate fulfillment/release | Unique DB constraints, locks, atomic RPC, event replay detection | Run database tests and race tests against local staging |
| Prompt injection/invented facts | Inputs untrusted, output ID allowlist; deterministic source rendering | 20–30 fresher cases incl. malicious JD and fact check |
| Token abuse | Input lengths, timeout, per-user cap, DB global authorization | Configure vendor spend caps, WAF/rate-limits, stress test |
| Upload attacks | Size, extension/magic, ZIP bounds, page cap, no original retention | Fuzz malformed PDF/DOCX; patch dependencies; isolate parsing worker if needed; add upload request rate limits |
| XSS | React escapes text, no raw HTML, header protections, no eval | CSP report-only policy must be tested and tightened/enforced, especially checkout. Review dependencies. |
| Credentials | Server-only environment, secret key never public, no .env committed | Rotate test/live credentials, review deployment variables and logs |
| Data loss | Managed backups planned; foreign keys and audit ledger | Configure paid backup tier, verify restore drill, retention and incident procedure |
| Abuse of trial/deletion | Verified OAuth, one account trial, global cap, explicit deletion confirmation | Bot protection, recent-auth challenge for deletion, failed-order reconciliation |
| Refund mismatch | Freeze unspent grant and preserve payment record | Manual refund review for consumed/partial purchases; capture/refund replay tests; documented support response |
| Reminder spam / duplicates | User sets follow-up date; idempotency header; bounded worker | Test opted-in email, domain authentication, retry and duplicate protection, notification opt-out design |
| Operational incident | Sanitized errors, DB generation status, aggregate admin | Configure real error reporting/alerts with PII scrub, on-call owner, incident runbook |

No software can be promised error-free or perfectly secure. This build has not been security-audited. Production requires actual external integration, locked dependency versions, automated checks, staging data-isolation tests, and a launch sign-off.

## 6. Deployment and operations

See README.md for local setup. Deploy a separate staging environment before production:
1. Create Supabase project(s), verify India-region availability, backups, project limits and environment separation. Run migrations locally first. Enable SMS OTP and phone confirmations; configure provider caps, native rate limits, region restrictions and Cloudflare Turnstile. Verify India SMS/DLT requirements with provider. Optionally enable Google OAuth and manual identity linking, allowlist callbacks. Disable unused signup providers.
2. Set up Anthropic with independent API key, model enabled, account spend/rate controls, match per-million paise rates in env. Benchmark exact model against real consented/redacted resumes.
3. Razorpay test mode: configure API ID/secret, signed webhook endpoint, capture setting, subscribe payment.captured and refund.processed; test real test-mode UPI/card flow. Verify webhook retries, duplicate and out-of-order events, unknown order alert and reconciliation. Configure live mode only after KYC/compliance approval.
4. Resend: validate sender domain; enable signed cron route using long random CRON_SECRET; test reminders and stale cleanup.
5. Vercel Pro: attach source repo, configure env keys (public two keys only), verify HTTPS, APP_ORIGIN, function duration/quotas, cron, preview isolation. No production secrets in previews. Configure custom domain.
6. Implement real operational alerts for spend, 5xx, failed webhook, stale generation, error spikes, and refund-review queue. Perform backup/restore and incident drill. Set retention; review legal policies, support contact, GST/tax with CA. Run independent security review before public rollout.
7. Complete SIGNOFF checklist. Begin with supervised 20–30 pilot students. Suspend payment/generation via provider and deployment controls if severe issues arise.

### Daily founder runbook
- Check admin today attempts, failed and estimated cost; compare to global authorization and Anthropic dashboard.
- Check Razorpay captured/settled/refunded, review unknown/failed webhook, compare amounts with database. Net receipts are not profit. Do not manually insert positive credits without auditable support policy.
- Check scheduled job logs for stale reservations and reminder failures. Check customer support and account deletion requests.
- Track activation-to-paid conversion, AOV, CAC, average credits used, refund %, time-to-resume, support time. Never track full resume or JD in analytics.
- If an incident risks user data or incorrect balances: suspend affected flows, secure logs without PII, revoke/rotate exposed credentials, investigate scope, repair using reviewed migrations, notify affected people/authorities as required by applicable law, resume after tests.

## 7. Economic assumptions and spending controls

The prior Business Launch Page modeled **176 paying students/month** at ₹311.50 average sale, roughly ₹54,824 monthly receipts and ₹30,037 pre-income-tax business profit after modeled costs and reserves. This is a hypothesis, not achieved sales. Prepaid seed prices ₹199/8, ₹299/20, ₹549/50 are editable in packs table after founder approval. One free trial, settings in database. Vercel Pro + Supabase Pro planning allowance about ₹4,900/month, plus development tools/domain/maintenance/other items approximating ₹8,000 fixed monthly; modeled ₹9,000 incl. setup recovery. AI ₹0.8–3 per successful generation assumed, plus failed attempts. Gateway estimate 2.36% incl. GST on platform fee. User must approve any actual service purchase. No accounts created or fees incurred by this build.

## 8. Release evidence and limitations

**Verified in this workspace:** Non-JSX server TypeScript files passed syntax-only parsing and sixteen dependency-free Node unit tests, including phone normalization, verified phone requirement, active session matching, same-name identity swap, evidence-tampering and export selection tests. Source files and migration statically authored.

**Not verified:** npm install timed out due restricted registry access. No package-lock.json, TypeScript build, full Next.js render or browser test, PostgreSQL/Supabase migration execution, e2e SMS OTP/Turnstile/linked Google/checkout/model/reminders, real PDF/DOCX parser/render integration, live cloud, load, dependency audit or security penetration tests. These are blockers; do not accept student data or payments until validated. Supabase and Razorpay credentials have not been supplied. No production environment exists. The code is an implementation candidate, not an error-free production certification.

### Sources
- Supplied PROJECT_BRIEF.md, prior Business Launch plan, and static inspection of career-ops-main.zip (local-first open source). No upstream implementation or brand assets copied; its fact-grounding and tracking patterns informed the approach.
- Supabase SSR and RLS: https://supabase.com/docs/guides/auth/server-side/creating-a-client and https://supabase.com/docs/guides/database/postgres/row-level-security
- PostgreSQL function privilege considerations: https://supabase.com/docs/guides/database/functions
- Razorpay checkout: https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps
- Claude API: https://platform.claude.com/docs/en/about-claude/pricing
- Provider pricing: https://vercel.com/pricing ; https://supabase.com/pricing ; https://resend.com/pricing ; https://razorpay.com/pricing

## 9. One-student account and anti-sharing design (v0.2)

### Policy and flow
One verified Indian mobile number can activate one student account at a time. SMS OTP proves control of a phone number, **not legal identity**. New enrollment requires phone OTP. Optional Google sign-in remains available only after the student links their own Google account from the active phone-authenticated account. Avoid direct phone-change linking via the provider to prevent ambiguous account linking. Existing unlinked Google accounts from the earlier draft cannot access the product; no production data was provisioned, so migration starts clean. If a staging user already has a profile, support must assess the legacy record before enrollment/locking.

Each successful login records the verified provider session UUID in student_accounts. A later login replaces it, and old sessions fail API checks and direct owner-data RLS. Logout clears only the matching active session. A shared cookie or deliberately shared OTP may still enable misuse; already-in-flight requests may finish. For production consider provider session limits and periodic reauthentication if needed. Never promise impossible device/person identification.

### Master profile
Before the first resume or pack purchase, the student explicitly reviews and confirms name, verified mobile, chosen contact email, location, education (college, degree, graduation year), and all source evidence. The phone is derived from confirmed Auth state, never trusted from a browser form. The database lock is transactional and immutable through browser-facing APIs. Profile evidence cannot include standalone phone numbers or emails; import text must be reviewed and moved to appropriate fields. Students with the same name remain separate because the phone, account, session and full source profile are bound. An email in the resume profile is user-supplied unless it is separately linked and verified; do not claim it is verified.

Real students need to add qualifications and fix mistakes. The strict release candidate intentionally has no automated unlock. The founder must set a support process before launch: authenticate requests via existing verified mobile or a carefully reviewed lost-number recovery flow, verify a plausible correction/additional evidence, never transfer paid credits to another person, record a minimal reason and operator/date in a restricted audit log, apply a reviewed service-only correction with an explicit migration/transaction, and invalidate incompatible history for future exports. Do not offer a general reset or edit access. The actual support correction/recovery workflow remains a release gate, not an implemented self-serve feature. Deleting an account removes its phone binding and personal records; the same phone could later re-enroll. No indefinite hidden blacklist or sensitive government-ID collection is implemented.

### Export hardening
The earlier export endpoint accepted arbitrary resume JSON. It now accepts only a completed generation UUID and a subset/order of that generation's stored evidence. The server reads the current student's locked profile and their own completed generation through RLS, checks identity and evidence equality, and preserves the education lines. UI shows non-editable identity and selectable evidence. All downloads use the locked verified phone. Arbitrary contact/name/education edits and arbitrary exports are rejected. Word remains editable once downloaded, as users need a professional application.

### Screenshots / external PDF edits
A web page cannot prevent OS screenshots, screen recordings, another camera, developer tools, or editing a downloaded PDF/Word file. Do not misrepresent this as DRM. The preview displays a masked mobile suffix and an opaque generation reference as a visible watermark, with a light overlay. Browser print CSS hides the workspace preview and directs users to official downloads; it is bypassable. Official PDF/Word files are intentionally clean to preserve student employability; no personal tracking watermark, fake verification badge or broken keyboard/copy controls. This is deterrence only. Preview watermarks may themselves be cropped or removed.

### OTP operation and costs
PHONE_OTP_ENABLED defaults false pending live provider setup. Supabase Auth phone confirmations, native CAPTCHA/Turnstile, rate limits, provider spending/geo controls, and legitimate India SMS sending compliance are mandatory. The UI has a 60-second resend timer; real abuse limits must be enforced by Supabase/provider, not the timer. OTPs are verified at Supabase, not stored by this application. OTP SMS charges are additional variable cost: obtain an actual quote and add sends per activated student, resend/failure rates and SMS tax to the earlier profit model. No SMS contract or paid service has been purchased.

### Release gates for the new controls
Run both SQL migrations in staging, then both SQL test scripts. Verify phone enroll/login, wrong/expired/reused OTP, CAPTCHA enforcement including direct Auth endpoints, sender limits, callback, linked Google same user UUID, revoked session and active-session race, attempted same-name source swap, profile lock consent, two users with identical names, direct database profile mutation, arbitrary export payload and cross-account generation ID, education preservation, account delete/re-enroll behavior, mask visibility and native screenshot limitations. Confirm legitimate correction and lost SIM support process and opt-in email: phone-only users cannot receive reminders until a verified email is available. No live OTP, database or full frontend build was executed in this workspace.

Sources: https://supabase.com/docs/guides/auth/phone-login ; https://supabase.com/docs/guides/auth/auth-captcha ; https://supabase.com/docs/guides/auth/sessions ; https://supabase.com/docs/guides/auth/auth-identity-linking ; https://supabase.com/docs/reference/javascript/auth-verifyotp

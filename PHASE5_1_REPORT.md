# TemoBay Phase 5.1 — Supabase Health Audit & Payment Verification Report

তারিখ: 2026-12-17  
স্কোপ: read-only audit, backup plan, payment verification, final checks  
নিরাপত্তা: Production DB পরিবর্তন করা হয়নি; real payment transaction করা হয়নি; production data delete করা হয়নি; secret প্রকাশ করা হয়নি।

## A. Supabase Error Investigation

### 1. Project access status

App configuration (`.env` / wrangler) Supabase project ref: `haluriugeiezsjlivddp`.

Connected Supabase integration account projects:

| Project | Ref | Status |
|---|---|---|
| film1 | ebulyxqkzcbqpxkelzix | INACTIVE |
| nazmul | bewzruiqexdzdtlrsehp | INACTIVE |
| erundev | biemrvkrliyhzzkabxoy | ACTIVE_HEALTHY |

Management API call for app ref `haluriugeiezsjlivddp` returned `403 Forbidden`. Therefore that project's dashboard errors, warnings and storage details cannot be read with the current integration access. The findings below are from read-only checks on the connected active project plus app-side code review.

### 2. PostgreSQL errors (7)

- TemoBay app does not use Supabase PostgreSQL. App database is PostgreSQL through Prisma (`DATABASE_URL` points to app Postgres; Supabase is used only for Auth OTP).
- Therefore the 7 PostgreSQL errors shown in the Supabase dashboard are not caused by TemoBay API routes.
- Connected active project (`biemrvkrliyhzzkabxoy`) logs for the last 24 hours showed normal checkpoints and one `could not receive data from client: Connection reset by peer`. No SQL error, missing-table error or migration error was observed.
- API route impact: none in app code for Supabase Postgres. Prisma-backed routes use app Postgres, not Supabase.

### 3. Authentication warnings (10)

Exact warning list for app project could not be retrieved because management access returned `403`. The public auth settings endpoint for the app project showed:

- Email auth enabled.
- Google OAuth enabled.
- Phone auth disabled.
- `mailer_autoconfirm` false.
- SMS provider set to Twilio, but phone auth disabled.

Common warning checklist to verify in Supabase Dashboard → Authentication:

1. Site URL must be the production HTTPS URL, not localhost.
2. Redirect URL allowlist must include auth callback and app URLs.
3. Configure custom SMTP; default Supabase email has a low hourly limit.
4. Review email confirmation policy (`mailer_autoconfirm`).
5. Enable HaveIBeenPwned password checks.
6. Set password minimum length to at least 8.
7. Set required password character classes.
8. Enable CAPTCHA for auth endpoints.
9. Enable forwarded-for IP handling when behind a proxy.
10. Require reauthentication before password changes.

The connected active project auth config showed these same risk areas: localhost `site_url`, empty `uri_allow_list`, null SMTP host, HIBP disabled, password minimum length 6, no required characters, CAPTCHA disabled, forwarded-for disabled, password reauthentication disabled.

### 4. Storage errors (3)

- TemoBay app uses Cloudinary for media storage. It does not use Supabase Storage.
- Connected active project storage health check returned healthy (`200`).
- No storage error was observed in the last 24 hours of connected project logs.
- If the dashboard storage errors are from the app Supabase project, investigate buckets, RLS policies, CORS, file size limits and upload paths. App code is not the source.

### 5. Database connection and Prisma connection

- `npx prisma validate`: passed.
- `npx prisma migrate status`: 6 migrations found; `20261217120000_add_cod_phase4` not yet applied.
- Prisma uses `@prisma/adapter-pg` with `DATABASE_URL`.
- Local Postgres port was reachable. Production database was not changed.
- Staging migration and rollback/re-apply were already verified in Phase 4.1.

## B. Database Backup

### 1. Current backup strategy audit

- App database backup plan exists in `BACKUP_ROLLBACK_PLAN.md`: `pg_dump -Fc` before migration, restore test on staging, `prisma migrate deploy`, rollback by restore.
- Staging migration and rollback/re-apply were verified.
- Production migration is still pending.
- Supabase connected active project has no backups and PITR disabled.
- App database has no automated backup schedule in the repository.

### 2. Automated backup configuration

- Supabase connected active project: backups list empty; PITR disabled.
- App database: no cron/scheduler configuration found in repository.
- Recommendation: schedule daily `pg_dump -Fc` to protected storage before any production migration.

### 3. Storage backup strategy

- App media is stored in Cloudinary. Cloudinary backup/export strategy is outside this repository.
- Supabase Storage is not used by the app.
- Recommendation: keep Cloudinary folder backups and verify restore process separately.

### 4. Backup restore procedure

1. Stop application writes or put app in maintenance mode.
2. Create a fresh dump: `pg_dump -Fc -f backup_YYYYMMDD_HHMM.dump "$DATABASE_URL"`.
3. Verify dump file exists and is non-empty.
4. Test restore on staging first: `pg_restore --clean --if-exists -d staging_db backup.dump`.
5. Run smoke tests on staging.
6. For production restore, use a new database or maintenance window.
7. Run `prisma migrate deploy` only after successful restore test.
8. Re-run tests, typecheck and build.

### 5. Destructive migration rule

No destructive migration was run during this phase. The pending COD migration remains unapplied. It will be applied only after backup and maintenance window approval.

## C. Payment Integration

### 1. bKash service layer review

File: `src/lib/payments/bkash.ts`

Functions:

- `isBkashConfigured()`
- `bkashCreatePayment()`
- `bkashExecutePayment()`
- `bkashQueryPayment()`
- `bkashRefund()`

Base URL comes from `BKASH_BASE_URL`, default sandbox URL:
`https://tokenized.sandbox.bka.sh/v2/tokenized-checkout`

Token is cached in memory with expiry. Secrets are read from server-side env only.

### 2. Payment initiation and callback verification

Initiation file: `src/lib/actions/payment.ts`

- Requires authenticated session.
- Loads only the user's parent order.
- Blocks re-initiation when payment is already `PAID`.
- Returns not-configured redirect when bKash env is missing.
- Amount:
  - advance order: `advancePaymentAmount ?? shippingCharge`
  - normal order: `total ?? subtotal`
- Stores gateway `paymentId` in `Payment.transactionId`.
- Stores gateway URL and initiation time in `Payment.gatewayResponse`.
- Redirects to bKash payment URL.

Callback file: `src/app/api/payments/bkash/callback/route.ts`

Verification steps:

- Requires `orderId` and `paymentId`.
- Loads order and payment.
- Returns success if already `PAID`.
- Rejects non-success status and marks payment/order failed.
- Calls `bkashExecutePayment(paymentId)`.
- Requires transaction status `completed` or `authorized`.
- Requires `trxId`.
- Compares gateway amount with server-calculated expected amount.
- Rejects if `trxId` is already used by another order.
- Requires callback `paymentId` to match stored payment id.
- Uses conditional `updateMany(... status = PENDING)` to prevent concurrent double payment.
- Marks `Payment` as `PAID`, `Transaction` as `COMPLETED`, and order payment status as `PAID`.
- Marks advance payment as `VERIFIED` for advance orders.
- On failure, marks payment and order as failed when not already paid.

### 3. Nagad and SSLCommerz stubs

Nagad:

- File: `src/lib/payments/nagad.ts`
- Functions: `isNagadConfigured`, `nagadCreatePayment`, `nagadVerifyPayment`
- `nagadCreatePayment` and `nagadVerifyPayment` throw `Nagad integration not configured`.
- Callback: `src/app/api/payments/nagad/callback/route.ts` returns `501`.

SSLCommerz:

- File: `src/lib/payments/sslcommerz.ts`
- Functions: `isSslCommerzConfigured`, `sslCommerzCreatePayment`, `sslCommerzVerifyPayment`
- Both service functions throw `SSLCommerz integration not configured`.
- Callback: `src/app/api/payments/sslcommerz/callback/route.ts` returns `501`.

These are intentionally not implemented and are not treated as successful payments.

### 4. Fake payment success response

No fake payment success response is used. Payment is marked `PAID` only after bKash execute returns a valid transaction id, valid status and matching amount. Nagad and SSLCommerz cannot mark an order paid.

### 5. Missing configuration report

bKash:

- `BKASH_APP_KEY`
- `BKASH_APP_SECRET`
- `BKASH_USERNAME`
- `BKASH_PASSWORD`
- `BKASH_BASE_URL` (optional; defaults to sandbox)
- `NEXT_PUBLIC_APP_URL` or `APP_URL` (callback base)

Nagad:

- `NAGAD_MERCHANT_ID`
- `NAGAD_MERCHANT_PRIVATE_KEY`
- `NAGAD_PUBLIC_KEY`
- `NAGAD_BASE_URL`

SSLCommerz:

- `SSLCOMMERZ_STORE_ID`
- `SSLCOMMERZ_STORE_PASSWORD`
- `SSLCOMMERZ_IS_LIVE`

### 6. Duplicate payment testing

Verified by code review:

- Repeated callback for an already paid order returns success without changing data.
- Repeated callback with a different `paymentId` for a paid order is rejected by stored payment id check.
- A transaction id already used by another order is rejected.
- Concurrent callbacks are guarded by conditional `updateMany` with `status = PENDING`.
- `Payment.transactionId` is unique in the schema.

Not live-tested because sandbox credentials are absent.

### 7. Incorrect amount testing

Verified by code review:

- Callback compares gateway `amount` with server-calculated expected amount.
- Expected amount uses advance shipping charge for advance orders and order total for normal orders.
- A mismatch throws before database update and marks payment/order failed.
- Client-supplied amount is never trusted.

Not live-tested because sandbox credentials are absent.

### 8. Order and payment status synchronization

On successful bKash callback:

- `Payment.status` → `PAID`
- `Payment.transactionId` → bKash `trxId`
- `Transaction.status` → `COMPLETED`
- `Order.paymentStatus` → `PAID`
- Advance order: `advancePaymentStatus` → `VERIFIED`, `advanceTransactionRef` → `trxId`
- On failed callback: `Payment.status` and `Order.paymentStatus` → `FAILED`

## D. Final Verification

| Check | Result |
|---|---|
| `npm test` | 37 test files, 311/311 passed |
| `npm run typecheck` | 0 errors |
| `npm run build` | successful |
| `npx prisma validate` | valid |
| `npx prisma migrate status` | 6 migrations; COD phase4 pending |
| Supabase connected active project health | auth/db/pooler/rest/storage healthy; realtime unhealthy |
| Supabase connected active project backups | none; PITR disabled |

API integration tests: no dedicated API integration test suite is present in the repository. Existing tests and build were run. Sandbox smoke tests were not run because payment credentials are missing.

Payment security tests: verified by code review for amount mismatch, duplicate transaction, callback payment id match, concurrency guard and no fake success. Live sandbox tests were not run.

## Remaining Actions

1. Connect or provide access to the Supabase project referenced by `SUPABASE_URL` (`haluriugeiezsjlivddp`) so its 7 PostgreSQL errors, 10 auth warnings and 3 storage errors can be audited directly.
2. Fix the 10 common auth warnings in that project: production site URL, redirect allowlist, SMTP, password policy, HIBP, CAPTCHA, forwarded-for and password reauthentication.
3. Create automated database backups and test restore before applying the pending COD migration.
4. Add bKash sandbox credentials and run sandbox payment smoke tests.
5. Implement Nagad and SSLCommerz service layers and callback verification.
6. Add admin COD/payment rules UI and override audit.
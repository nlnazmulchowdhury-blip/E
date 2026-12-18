# TemoBay — Production Readiness Audit Report

তারিখ: 2026-12-17  
স্কোপ: Audit ও Report শুধুমাত্র। Production DB, migration, payment, courier booking করা হয়নি।

## 0. যাচাই করা বিষয়

- Typecheck: `tsc --noEmit` → সফল (0 error)।
- Tests: `vitest run` → 37 ফাইল, 311/311 পাস।
- Build: `npm run build` → সফল।
- DB migration: `prisma migrate status` → "Database schema is up to date!" (কিন্তু COD কলাম ডাটাবেসে নেই — নিচে দেখুন)।

---

## 1. API Routes তালিকা ও যাচাই

মোট ৮টি API route পাওয়া গেছে:

| Route | Method | Auth | অবস্থা |
|---|---|---|---|
| `/api/auth/[...nextauth]` | GET/POST | NextAuth | READY (লগইন/সেশন) |
| `/api/images/[id]` | GET | পাবলিক | READY (MediaAsset সার্ভ) |
| `/api/search/suggest` | GET | পাবলিক | READY (autocomplete, zod validated) |
| `/api/support/chat` | POST | ঐচ্ছিক সেশন | READY (AI backend proxy) |
| `/api/upload` | POST | রোল-ভিত্তিক | READY (Cloudinary, admin/seller/staff) |
| `/api/gorse/sync` | POST | ADMIN | READY (gorse enabled হলে) |
| `/api/courier/sync` | GET/POST | Bearer secret | NEEDS CONFIGURATION (`COURIER_SYNC_SECRET` খালি) |
| `/api/courier/webhook/[provider]` | POST | webhook secret | NEEDS CONFIGURATION (সব secret খালি) |

### Authorization যাচাই
- `/api/upload`: ADMIN/STAFF/SELLER + approved seller profile — কোডে যাচাই আছে।
- `/api/gorse/sync`: ADMIN রোল চেক আছে।
- `/api/courier/sync`: Bearer token timing-safe compare আছে (secret সেট হলে)।
- `/api/courier/webhook/[provider]`: `timingSafeEqual` দিয়ে secret compare আছে; duplicate event prevention (`claimEvent`) আছে।

### Invalid / Duplicate Request
- Webhook duplicate: `claimEvent` SiteSetting-এ event id track করে → duplicate হলে `{duplicate:true}` ফেরত।
- Search suggest: zod schema + catch fallback।
- Support chat: JSON parse guard, MAX_MESSAGES/MAX_INPUT_CHARS।
- Upload: MIME/size/purpose validation আছে।

### সীমাবদ্ধতা
- Rate limiting কোনো route-এ নেই।
- CSRF token আলাদা নেই (NextAuth cookie-based; server actions ব্যবহৃত)।

---

## 2. Payment Readiness

### বাস্তবায়ন অবস্থা
- Payment method enum: COD, BKASH, NAGAD, SSLCOMMERZ আছে।
- Payment/PaymentStatus/Transaction মডেল আছে।
- **কোনো gateway SDK/integration code নেই** — bKash/Nagad/SSLCommerz-এর API call, verification, webhook/callback route নেই।
- Checkout-এ `paymentMethod` শুধু DB-তে সংরক্ষিত হয়; প্রকৃত পেমেন্ট শুরু/যাচাই হয় না।
- Advance payment flow: `advancePaymentStatus` field + checkout enforcement আছে, কিন্তু verification callback নেই।

### Gateway অবস্থা
| Gateway | অবস্থা |
|---|---|
| bKash | NOT IMPLEMENTED |
| Nagad | NOT IMPLEMENTED |
| SSLCommerz | NOT IMPLEMENTED |

### প্রয়োজনীয় Configuration (প্রতিটির জন্য)
bKash:
- `BKASH_APP_KEY`, `BKASH_APP_SECRET`, `BKASH_USERNAME`, `BKASH_PASSWORD`
- `BKASH_BASE_URL` (sandbox/production), `BKASH_CALLBACK_URL`

Nagad:
- `NAGAD_MERCHANT_ID`, `NAGAD_MERCHANT_PRIVATE_KEY`, `NAGAD_PUBLIC_KEY`
- `NAGAD_BASE_URL`, `NAGAD_CALLBACK_URL`

SSLCommerz:
- `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`
- `SSLCOMMERZ_IS_LIVE`, success/fail/cancel callback URLs

সাধারণ:
- `PAYMENT_WEBHOOK_SECRET` (gateway callback signature verify)
- Idempotency key handling (Transaction.reference unique আছে, কিন্তু gateway transaction id unique check callback-এ করা হয় না)
- Refund API integration নেই

### Idempotency / Refund
- Payment.transactionId unique → DB-level duplicate guard আছে।
- Refund: order-status-change-এ REFUNDED status-এ Transaction (REFUND) create হয় reference `ref-<orderNumber>` unique check দিয়ে। কিন্তু gateway refund API call নেই।

---

## 3. Courier Readiness

| Provider | অবস্থা |
|---|---|
| RedX | PARTIAL (charge, parcel create, track, webhook sync) — NEEDS CONFIGURATION |
| Steadfast | NOT IMPLEMENTED (secret/env নেই, API client নেই) |
| Pathao | NOT IMPLEMENTED (secret/env নেই, API client নেই) |

### RedX
- API client: `src/lib/redx.ts` (charge, areas, pickup stores, create parcel, track, parcel info)।
- Parcel creation: `seller-shipping.ts` → `createRedxPickup` (RedX-এর জন্য)।
- Tracking sync: `courier-sync.ts` (RedX track + parcel info)।
- Webhook: route আছে, secret env `REDX_WEBHOOK_SECRET` খালি → 503।
- Cron sync: `/api/courier/sync` → `COURIER_SYNC_SECRET` খালি → 503।

### প্রয়োজনীয় Configuration
- `REDX_WEBHOOK_SECRET`, `PATHOA_WEBHOOK_SECRET`, `STEADFAST_WEBHOOK_SECRET`
- `COURIER_SYNC_SECRET` (Cron authorization)
- Admin delivery couriers settings-এ RedX apiBaseUrl/apiKey/storeId (DB SiteSetting `delivery.couriers`) — এখনো সেট করা হয়নি (default list check করতে হবে)।
- Steadfast/Pathao: API client + parcel create + tracking + webhook parser লিখতে হবে।

### Error Handling
- RedX 404 / "No parcel data" → স্পষ্ট বার্তা।
- Network error → 502/try-catch।
- Steadfast/Pathao: নেই।

---

## 4. Database Integrity

### Schema / Migration
- Prisma schema-তে COD fields (User, Order, CodRestrictionAudit) আছে।
- Migration folder-এ COD migration নেই (শেষ migration: `20261207184500_add_search_query_log`)।
- **DB-তে COD কলাম নেই** (runtime error: `User.codEligibilityStatus does not exist`) → migration/db push pending।
- `prisma migrate status` "up to date" বলে, কারণ migration history COD পরিবর্তন ট্র্যাক করে না।

### সম্পর্ক (Relations)
- Order ↔ User, SellerProfile, OrderItem, Payment, Shipment, Commission, Transaction, ReturnRequest, OrderStatusHistory — সংজ্ঞায়িত।
- Parent/Sub-order tree: `OrderTree` self-relation।
- Inventory ↔ Product/Variant unique `[productId, variantId]`।

### Index
- প্রয়োজনীয় index বেশিরভাগ আছে (userId, parentId, sellerId, status, orderId)।
- অতিরিক্ত সুপারিশ: `Order(cancellationCategory)`, `Order(advancePaymentStatus)`, `Transaction(status,type)` — বর্তমানে নেই।
- `User(codEligibilityStatus)` index নেই — প্রয়োজন হলে যোগ করতে হবে।

### Backup / Restore
- Backup strategy কোডবেসে নেই। Production DB backup/restore plan আলাদা করতে হবে (managed Postgres automated backup + manual `pg_dump`)।

---

## 5. Business Logic Audit

| বিষয় | অবস্থা | মন্তব্য |
|---|---|---|
| COD Rules | READY | threshold 1000, new customer rule, restriction |
| Advance Payment Rules | PARTIAL | enforcement + fields আছে; gateway verification নেই |
| Order Cancellation Rules | READY | classification + stock restore + user counter |
| Rejected Parcel Rules | PARTIAL | RETURNED flow + commission reversal আছে; customer penalty logic শুধু cancellation-এ |
| Seller Commission | READY | per-item commission, rate from seller profile |
| Seller Wallet | READY | balance increment/decrement, withdrawal request |
| Refund | PARTIAL | DB transaction record আছে; gateway refund নেই |
| Delivery Charge | READY | RedX API + fallback fixed rate; not hardcoded (RedX ব্যবহার) |
| Stock Management | READY | atomic conditional decrement + restore on cancel |

### COD eligibility বিস্তারিত
- নতুন কাস্টমার: cartTotal ≤ 1000 → COD allowed; > 1000 → advance delivery charge (BKASH/NAGAD), বাকি COD।
- প্রথম অর্ডার সফল → `successfulDeliveries` increment, `consecutiveCustomerRejections` reset।
- কাস্টমার-দায়ী বাতিল → restriction → সব পরবর্তী অর্ডারে advance mandatory।
- Seller/platform/courier/stock/technical cancel → `customerResponsible=false`, restriction trigger হয় না।

### বাতিল শ্রেণিবিন্যাস
- Fields: `cancellationReason`, `cancellationCategory`, `cancelledBy`, `customerResponsible`, `previousOrderId`, `timestamp` (createdAt/updatedAt), `adminVerificationStatus`।
- Categories: CUSTOMER_REJECTED, CUSTOMER_CANCELLED, SELLER_CANCELLED, OUT_OF_STOCK, COURIER_FAILED, PLATFORM_ERROR, OTHER — enum আছে।
- `changeOrderStatus` cancel-এ category set করে role অনুযায়ী।

---

## 6. Final Production Checklist

### READY
- Auth (NextAuth) + role-based access
- Product/Category/Inventory/Cart/Order core
- COD eligibility logic (server-side)
- Order cancellation classification + stock restore
- Commission creation + seller balance on delivery
- Withdrawal request + admin approve/reject
- RedX charge/area/pickup/tracking (code)
- Webhook signature verify (timingSafeEqual) + duplicate prevention
- Atomic stock decrement
- Typecheck + 311 tests + build

### NEEDS CONFIGURATION
- `COURIER_SYNC_SECRET`, `REDX_WEBHOOK_SECRET`, `PATHOA_WEBHOOK_SECRET`, `STEADFAST_WEBHOOK_SECRET`
- RedX credentials in admin delivery couriers settings
- `AUTH_SECRET` (বর্তমানে দুর্বল/ছোট — শক্তিশালী secret দরকার)
- `RESEND_API_KEY` (OTP email)
- `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN`
- Cloudinary (সেট আছে) — OK
- Supabase auth (সেট আছে) — OK
- DB migration apply (COD columns)
- Cron scheduler for `/api/courier/sync`

### NOT IMPLEMENTED
- bKash/Nagad/SSLCommerz gateway integration + verification + callback + refund
- Steadfast & Pathao API clients + parcel + tracking + webhook parser
- Admin COD & Payment Rules UI + manual override audit
- Payment gateway webhook/callback routes
- Rate limiting / advanced security
- DB backup/restore automation
- Admin override CodRestrictionAudit creation (service আছে, admin action নেই)

---

## 7. Production Deployment-এর আগে বাধ্যতামূলক কাজ

1. DB migration apply: `prisma migrate dev`/`db push` (COD columns + CodRestrictionAudit) — permission নিয়ে চালাতে হবে।
2. সব empty secret সেট করা (courier + sync + resend + sentry + auth secret)।
3. Payment gateway integration + verification + callback + idempotency + refund implement করা।
4. Steadfast/Pathao integration implement করা (অথবা শুধু RedX ব্যবহার সিদ্ধান্ত)।
5. Admin COD & Payment Rules পেজ + manual override audit implement।
6. RedX credentials admin settings-এ সেট করা ও sandbox test।
7. Cron job configure (`/api/courier/sync`)।
8. DB backup strategy (automated + tested restore)।
9. Security review: rate limiting, webhook secret rotation, AUTH_SECRET strength।
10. Final regression: tests + typecheck + build + smoke test (payment/courier)।

---

## সংক্ষেপ

Core e-commerce + COD logic + RedX partial courier + webhook security কাঠামো প্রস্তুত।  
Payment gateway, Steadfast/Pathao, admin COD rules UI, DB migration, secret configuration — এগুলো ছাড়া production deploy করা যাবে না।
# TemoBay Database Architecture Audit

তারিখ: 2026-12-17  
মোড: read-only audit  
নিরাপত্তা: কোনো database পরিবর্তন করা হয়নি; migration apply করা হয়নি; production data পরিবর্তন করা হয়নি।

## 1. Primary database confirmation

User-confirmed primary database: Supabase PostgreSQL.

App access path:

- Local development: `DATABASE_URL` → `postgresql://postgres:postgres@localhost:5432/ecommerce`
- Cloudflare Workers production: `hyperdriveConnectionString()` → Hyperdrive binding → Supabase PostgreSQL
- Fallback: `process.env.DATABASE_URL`

So the same Prisma schema and migrations target Supabase PostgreSQL in production through Hyperdrive.

## 2. Prisma datasource configuration

File: `prisma/schema.prisma`

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}
```

Findings:

- Provider is PostgreSQL. This matches Supabase PostgreSQL.
- `url` uses `DATABASE_URL`.
- `directUrl` is not configured.
- Prisma client uses `@prisma/adapter-pg` (`src/lib/prisma.ts`).
- Client creation is lazy, so builds do not require a live DB connection.

Recommendation: For Supabase pooled connections, add `directUrl = env("DIRECT_URL")` and set `DIRECT_URL` to the direct Supabase connection string. Use `DIRECT_URL` for migrations and `DATABASE_URL`/Hyperdrive for runtime queries.

## 3. DATABASE_URL and DIRECT_URL

| Item | Status |
|---|---|
| `DATABASE_URL` | Set in `.env` to localhost for local dev |
| `DIRECT_URL` | Not defined in schema or `.env` |
| Production `DATABASE_URL` | Expected in Cloudflare/Supabase environment; not stored in repository |
| Hyperdrive binding | Present in `wrangler.jsonc`; production binding points to Supabase PostgreSQL |

Finding: There is no direct migration URL in the project configuration. This is a gap for Supabase production migrations.

## 4. Models and relations

Prisma schema has 31 models.

Models:

1. User
2. AdminRequest
3. Address
4. SellerProfile
5. Shop
6. ShopFollow
7. Category
8. Product
9. ProductVariant
10. Inventory
11. ProductImage
12. Review
13. WishlistItem
14. CartItem
15. Order
16. OrderStatusHistory
17. OrderItem
18. Payment
19. Transaction
20. Commission
21. Shipment
22. ReturnRequest
23. Coupon
24. Withdrawal
25. Notification
26. AuditLog
27. CodRestrictionAudit
28. Banner
29. MediaAsset
30. SiteSetting
31. SearchQueryLog

Key relations:

- `User` → `Address`, `Order`, `CartItem`, `WishlistItem`, `Review`, `Notification`, `Transaction`, `SellerProfile`
- `SellerProfile` → `Shop`, `Product`, `Order`, `OrderItem`, `Commission`, `Withdrawal`, `Transaction`
- `Order` parent/child relation through `parentId`
- `Order` → `OrderItem`, `OrderStatusHistory`, `Payment`, `Transaction`, `Shipment`, `ReturnRequest`
- `Payment` ↔ `Order` (one payment per parent order)
- `Product` → `ProductVariant`, `Inventory`, `ProductImage`, `Review`
- `SellerProfile.balance` stores seller wallet balance
- `Commission`, `Withdrawal`, `Transaction` track seller financial ledger

No separate `Wallet` model exists. Seller wallet data is stored in `SellerProfile.balance` plus `Commission`, `Withdrawal` and `Transaction`.

## 5. Business data source mapping

| Business data | Primary source | Notes |
|---|---|---|
| Users | Supabase PostgreSQL (`User`) | App-owned user table |
| Sellers | Supabase PostgreSQL (`SellerProfile`, `Shop`) | Includes balance and payout details |
| Products | Supabase PostgreSQL (`Product`, variants, inventory, images) | Soft delete via `deletedAt` |
| Orders | Supabase PostgreSQL (`Order`, `OrderItem`, history) | Parent/child orders |
| Payments | Supabase PostgreSQL (`Payment`, `Transaction`) | Gateway transaction IDs stored here |
| Seller wallet | Supabase PostgreSQL (`SellerProfile.balance`, commissions, withdrawals) | No separate wallet table |
| Media files | Cloudinary | DB stores URLs/public IDs |
| Auth identities/OTP | Supabase Auth (`/auth/v1/otp`) | Separate from Prisma `User`; app calls with `create_user: true` |
| Rate limits | Upstash Redis | Ephemeral counters; in-memory fallback |
| Recommendations | Gorse | External sync, not primary business DB |
| Courier data | Courier APIs | External; DB stores shipment/order references |
| AI saas sessions | Supabase table `telegram_personal_sessions` or Mongo fallback | Separate standalone app, not TemoBay core business DB |

## 6. Database migrations and production schema consistency

Migration files:

1. `0_baseline`
2. `20261117071018_super_admin_phase3`
3. `20261117090908_add_admin_request`
4. `20261118073507_seller_rejection_reason_address`
5. `20261207184500_add_search_query_log`
6. `20261217120000_add_cod_phase4`

Status:

- `npx prisma migrate status`: 6 migrations found; `20261217120000_add_cod_phase4` not yet applied.
- Production schema consistency cannot be confirmed from this environment because the production migration is pending.
- Staging migration and rollback/re-apply were verified in Phase 4.1.

Finding: Production Supabase schema is behind the repository schema by one migration. Apply it only after backup and maintenance window approval.

## 7. Duplicate database or synchronization systems

Identified synchronization/duplicate data systems:

- Supabase Auth may create auth users independently from the Prisma `User` table because OTP requests use `create_user: true`.
- Gorse recommendation sync reads users/products from Prisma and pushes to Gorse.
- Courier sync updates shipment/order state from external courier APIs.
- Cloudinary stores media; database stores references.
- Standalone AI SaaS uses its own Supabase table or Mongo fallback for Telegram sessions.
- Upstash Redis stores temporary rate-limit counters.

Core business data (users, sellers, products, orders, payments, wallet) is not duplicated across multiple primary databases. It lives in Supabase PostgreSQL through Prisma. External systems hold derived or integration-specific data.

## 8. Audit conclusion

- Primary business database is Supabase PostgreSQL, accessed by Prisma.
- Production access uses Hyperdrive; local dev uses `DATABASE_URL`.
- Schema has 31 models covering users, sellers, products, orders, payments and seller wallet.
- No separate wallet model; seller balance is in `SellerProfile`.
- One migration is pending and must be applied with backup.
- Configuration gap: no `DIRECT_URL` for Supabase migrations.
- No database change was made during this audit.
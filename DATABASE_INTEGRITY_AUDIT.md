# TemoBay Database Integrity Audit

তারিখ: 2026-12-17  
মোড: read-only audit  
ডাটাবেস: Supabase PostgreSQL (local audit instance)  
কোনো production data পরিবর্তন, migration apply বা table/column delete করা হয়নি।

## Audit Summary

- Prisma schema has 31 models.
- Actual database has 31 base tables plus `_prisma_migrations`.
- Schema diff shows only the pending COD migration difference.
- Duplicate records: none found in checked unique fields.
- Orphan records: none found in checked foreign keys.
- Business integrity: 2 order total mismatches due to un-stored extra weight charge; 1 paid payment without transaction ID; 2 orders without transaction ledger rows.

## 1. Prisma Schema Audit

### Models

31 models: User, AdminRequest, Address, SellerProfile, Shop, ShopFollow, Category, Product, ProductVariant, Inventory, ProductImage, Review, WishlistItem, CartItem, Order, OrderStatusHistory, OrderItem, Payment, Transaction, Commission, Shipment, ReturnRequest, Coupon, Withdrawal, Notification, AuditLog, CodRestrictionAudit, Banner, MediaAsset, SiteSetting, SearchQueryLog.

### Relations and foreign keys

- 44 foreign keys exist in the database.
- Core relations are intact: User → Order, Order → OrderItem/Payment/Transaction/Shipment, Product → Inventory/ProductImage/Variant, SellerProfile → Product/Commission/Withdrawal.
- `Order` supports parent/child orders through `parentId`.
- `Payment` is one-to-one with parent `Order`.

### Missing fields

- `Order` stores `subtotal`, `shippingCharge`, `discount` and `total`, but does not store `extraWeightCharge`. Checkout adds extra weight charge to `total`, so the stored total cannot be fully recalculated from stored fields.
- No separate `Wallet` model exists. Seller wallet balance is stored in `SellerProfile.balance`.

### Nullable and required fields

- `Payment.transactionId` is nullable. This allows a paid payment row without a gateway transaction ID.
- Most business IDs and amounts are required.
- Optional fields such as `Product.sellerId`, `Order.sellerId`, `Review` fields and bank/payment details are nullable as expected.

### Unique constraints

- Checked unique fields have no duplicates: User.email, Order.orderNumber, Transaction.reference, Coupon.code, Product.slug, Category.slug, SellerProfile.userId, Shop.sellerProfileId, SiteSetting.key, Payment.transactionId (non-null), Inventory (productId, variantId).

### Indexes

- 92 indexes exist.
- 8 foreign-key columns have no dedicated index:
  - Category.parentId
  - Review.userId
  - WishlistItem.userId
  - CartItem.userId
  - ReturnRequest.orderId
  - OrderStatusHistory.changedByUserId
  - AdminRequest.reviewedById
  - User.staffSellerId

## 2. PostgreSQL Integrity

### Schema vs Prisma schema

- `prisma migrate diff` shows only the pending COD migration differences.
- Missing from current database: `CodRestrictionAudit` table, COD columns on `User` and `Order`, and COD-related enums.
- All other schema objects match the Prisma schema.

### Duplicate records

- No duplicate records found in checked unique business fields.

### Foreign key integrity

- No orphan records found in checked foreign keys.

### Migration history

- `_prisma_migrations` has 5 applied migrations.
- Repository has 6 migration files.
- Pending migration: `20261217120000_add_cod_phase4`.

## 3. E-commerce Business Integrity

### Order and payment

- Parent orders: 4.
- Child orders: 4.
- Payments: 4.
- Paid payments without paid order: 0.
- Paid orders without paid payment: 0.
- 1 payment is `PAID` but has no `transactionId` (demo data).
- 2 orders have no `Transaction` ledger row (demo data).

### Product and inventory

- Products: 16.
- Inventory rows: 20.
- Negative inventory: 0.
- Products without inventory: 0.

### Seller and commission

- Sellers: 2.
- Commissions: 2.
- Commission rows without seller: 0.

### Seller wallet and withdrawal

- Withdrawals: 0.
- Withdrawals exceeding seller balance: 0.

### Refund and cancellation

- Return requests: 0.
- Order cancellation restores stock inside a transaction.

### COD restriction

- COD phase 4 schema is not applied in the audited database.
- COD eligibility logic exists in application code, but database support is pending.

### Courier tracking

- Shipments: 4.
- Shipment orphan records: 0.

## 4. Transaction Safety

Atomic transactions are used in:

- Checkout order creation: `src/lib/actions/checkout.ts`
- Order cancellation: `src/lib/actions/orders.ts`
- Order status change and wallet credit/debit: `src/lib/order-status-change.ts`
- bKash callback payment update: `src/app/api/payments/bkash/callback/route.ts`
- Admin operations: `src/lib/actions/admin.ts`
- Seller operations: `src/lib/actions/seller.ts`

Findings:

- Stock deduction is conditional and rolls back on failure.
- Commission credit uses a reference check to avoid duplicate credit.
- Returned orders reverse seller balance inside the same transaction.
- Payment callback uses conditional update to prevent concurrent double payment.

## 5. Performance

- Connection pooling: Hyperdrive is used in production; local Node uses a process pool. Workers limit pool size to 5.
- 8 foreign-key columns lack dedicated indexes and may cause slower joins/filtering.
- Some operations loop over order items for stock restore; this is acceptable for current scale but may become slow for large orders.
- Checkout calls delivery charge calculation twice in some paths; this is an application-level inefficiency, not a database issue.

## 6. Categorized Findings

### CRITICAL

| # | File/Model | Problem | Business Impact | Recommended Fix |
|---|---|---|---|---|
| 1 | `User`, `Order`, `CodRestrictionAudit` | COD phase 4 migration is not applied | COD eligibility, advance payment and restriction features may fail at runtime | Back up database, then run `prisma migrate deploy` in maintenance window |

### HIGH

| # | File/Model | Problem | Business Impact | Recommended Fix |
|---|---|---|---|---|
| 2 | `prisma/schema.prisma` | No `directUrl` configured for Supabase | Migrations may use pooled connection and fail or be unsafe | Add `directUrl = env("DIRECT_URL")` and set direct Supabase URL |
| 3 | `Order` | `extraWeightCharge` is not stored, but included in `total` | Order total cannot be fully audited or reconciled | Store `extraWeightCharge` or fold it into `shippingCharge` |
| 4 | `User` vs Supabase Auth | Supabase Auth creates identities separately from Prisma `User` | Identity mismatch and reconciliation risk | Document identity flow and align account creation |
| 5 | `Payment` | Paid payment without `transactionId` in audited data | Financial reconciliation gap | Require transaction ID before marking payment paid |

### MEDIUM

| # | File/Model | Problem | Business Impact | Recommended Fix |
|---|---|---|---|---|
| 6 | `Transaction` | 2 parent orders have no payment transaction ledger row | Incomplete financial audit trail | Ensure transaction row is created for every order |
| 7 | Multiple FK columns | 8 foreign-key columns lack dedicated indexes | Slower joins and lookups as data grows | Add Prisma `@@index` for listed columns |
| 8 | `src/lib/actions/orders.ts`, `src/lib/order-status-change.ts` | Loops over order items for stock restore | Slower cancellation/delivery updates for large orders | Batch or optimize item processing |

### LOW

| # | File/Model | Problem | Business Impact | Recommended Fix |
|---|---|---|---|---|
| 9 | `Payment` | `transactionId` is nullable | Allows paid rows without gateway reference | Make transaction ID required after successful payment |
| 10 | Checkout flow | Delivery charge calculated twice in some paths | Minor performance overhead | Cache or reuse delivery charge result |

## Final Verification

- `npm test`: 311/311 passed
- `npm run typecheck`: 0 errors
- `npm run build`: successful
- `npx prisma validate`: valid
- `npx prisma migrate status`: 5 applied, 1 pending
- Database duplicate check: no duplicates
- Database orphan check: no orphans
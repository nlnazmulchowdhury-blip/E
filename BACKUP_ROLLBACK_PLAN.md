# Backup & Rollback Plan (Phase 4)

## Database Migration
- Before migration: `pg_dump -Fc -f backup_YYYYMMDD_HHMM.dump "$DATABASE_URL"`
- Verify restore on staging: `pg_restore --clean --if-exists -d staging_db backup.dump`
- Migration apply: `prisma migrate deploy` (staging first)
- Rollback: restore from backup dump; re-run previous migration state
- No DROP/DELETE in migration; all new columns have DEFAULT

## Security Changes
- AUTH_SECRET rotation: keep old secret for 24h if possible; re-login required
- Rate limiting: can be disabled by removing middleware calls; no data impact
- Webhook changes: backward compatible (timestamp optional)

## Verification
- Typecheck + tests + build after each change
- Smoke test: login, register OTP, search, support chat, upload, courier sync/webhook
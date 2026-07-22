# Multi-tenant migration runbook

## Before you start
1. Take a full MySQL backup of the production database.
2. Schedule a short maintenance window.
3. Deploy this code build **after** (or with) the schema migration.

## Steps
1. Apply the additive migration:
   ```bash
   mysql -u "$DB_USER" -p"$DB_PASSWORD" "$DB_NAME" < drizzle/0001_multi_tenant.sql
   ```
2. Seed permission catalog, Dine tenant roles, and defaults:
   ```bash
   npm run db:seed
   ```
3. Verify backfill (should all return `0` for tenant-owned tables except Super Admin users):
   ```sql
   SELECT COUNT(*) FROM staff WHERE tenant_id IS NULL;
   SELECT COUNT(*) FROM sections WHERE tenant_id IS NULL;
   SELECT COUNT(*) FROM attendance WHERE tenant_id IS NULL;
   SELECT email, tenant_id FROM users;
   ```
4. After verification, uncomment and run the harden/`NOT NULL` + composite unique steps at the bottom of `drizzle/0001_multi_tenant.sql`.
5. **Force re-login** for all users — JWT payload now includes `tenantId`, `tenantSlug`, and `roleId`.

## Environment
- `JWT_SECRET` — required in production (no fallback).
- `STORAGE_DRIVER=local` (default) writes logos under `public/uploads/`.
- For S3-compatible storage, set `STORAGE_DRIVER=s3` and the `S3_*` vars from `.env.example`.
- Install `sharp` (already in package.json) for logo optimization.

## URLs after cutover
- Login: `/login` (unchanged)
- Super Admin: `/super-admin/dashboard`
- Tenant app: `/{tenantSlug}/dashboard` (seeded Dine n Me → `/dine/dashboard`)
- Legacy bookmarks like `/dashboard` are redirected to `/{tenantSlug}/dashboard` when a valid session exists.

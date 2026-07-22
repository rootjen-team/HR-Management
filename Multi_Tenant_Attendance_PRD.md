# Product Requirements Document (PRD) — v2

# Centralized Multi-Tenant QR Attendance Platform
### (Expansion of the "Dine n Me" QR Attendance Tracker)

---

## 0. Context & Migration Note
This PRD extends an **already-built, single-tenant** system (Next.js App Router, TypeScript, Tailwind, Drizzle ORM, MySQL, JWT, QR attendance). The existing "Dine n Me" instance becomes **tenant #1** in the new platform. All schema, auth, and routing changes below must be designed as **additive migrations**, not a rewrite — existing staff, attendance, and user data must be preserved and backfilled with a `tenant_id`.

---

## 1. Vision
A single, centrally-hosted platform where **one Super Admin** manages many independent organizations ("tenants" — hotels, shops, textile stores, etc.). Every tenant gets its own branded dashboard, its own URL segment, its own settings, and its own staff/attendance data — while sharing one codebase, one database, and one login gateway.

**Core principle:** *One login. Many shops. Fully isolated data. Fully branded experience.*

---

## 2. Multi-Tenancy Model

- **Isolation strategy:** Shared database, shared schema, row-level isolation via `tenant_id` (simplest to migrate from the existing single-tenant DB; revisit schema-per-tenant only if scale demands it later).
- Every tenant-owned table (`staff`, `shifts`, `sections`, `attendance`, `attendance_logs`, `audit_logs`, `system_settings`, `holidays`, etc.) gets a mandatory `tenant_id` foreign key + index.
- `users` table gets `tenant_id` (nullable — Super Admin has `tenant_id = NULL` since they belong to no single tenant).
- A middleware/query layer (Drizzle) must **enforce tenant scoping on every query** — no query should ever be able to leak cross-tenant data. Recommend a central `withTenant(tenantId)` query helper rather than repeating `.where(eq(table.tenantId, id))` ad hoc everywhere.

---

## 3. Roles & Permissions (Enhanced RBAC)

### 3.1 New: Dynamic Role Management
Move from hardcoded roles (Super Admin / Admin / Manager) to a **role + permission matrix**:

- `roles` table: `id`, `tenant_id` (nullable for global/system roles), `name`, `description`, `is_system_role`, `created_by`, timestamps.
- `permissions` table: `id`, `key` (e.g. `staff.create`, `attendance.manual_edit`, `reports.export`, `settings.update`), `label`, `category`.
- `role_permissions` join table: `role_id`, `permission_id`.
- Super Admin can:
  - Create a role, name it, and assign a set of permissions via checkbox/matrix UI.
  - Edit an existing role's permission set at any time (changes apply immediately to all users holding that role).
  - Clone a role as a starting template.
  - Mark certain roles as system-protected (e.g. "Super Admin" itself cannot be edited/deleted).
- Existing Admin/Manager permission sets should be **seeded as default roles** on migration so current behavior doesn't break.

### 3.2 Role Scope
- **Super Admin** — global, one seeded account, `tenant_id = NULL`. Not tied to any organization.
- **Tenant-level roles** (Admin, Manager, or any custom role Super Admin creates) — always tied to exactly one `tenant_id`.
- A user is created with exactly two required associations: **Role + Organization (tenant)**. A user cannot exist without both (except Super Admin).

---

## 4. Tenant (Organization) Management

### 4.1 Create Tenant
Super Admin can create a tenant with:
- Organization name (legal/internal name)
- Brand/display name
- Unique slug / sub-path (e.g. `dine`, `mallika`) — validated: lowercase, URL-safe, unique, immutable after go-live (or editable with redirect handling)
- Contact mobile number
- Address
- Theme: primary color, secondary/accent color (stored as hex values, applied via CSS variables at runtime)
- Logo (see §6)
- Additional branded images (splash/loader, favicon — see §6.2)
- Status: Active / Suspended / Trial
- Enabled feature flags (see §4.3)

### 4.2 Tenant Settings (Super Admin controlled, tenant-scoped)
`system_settings` becomes tenant-scoped with a **global default** fallback layer:
- JWT expiry time
- Minimum checkout gap
- Timezone
- QR expiry (optional)
- Session token validity — **per role**, not just per tenant (e.g. Manager sessions expire faster than Admin sessions)
- Grace minutes
- Company display name (fallback to brand name if unset)

Design as a two-tier settings resolver:
1. `system_settings_defaults` (platform-wide defaults, Super Admin editable)
2. `system_settings` (per-tenant overrides — falls back to defaults when a value is null)

### 4.3 Feature Flags (per tenant)
Since different shop types may need different modules (e.g. a textile shop may not need "shift" complexity a hotel needs), add a `tenant_features` table: `tenant_id`, `feature_key`, `enabled`. Super Admin toggles which modules a tenant's dashboard shows (e.g. `leave_management`, `overtime_reports`, `holiday_calendar`, `dark_mode`).

---

## 5. Routing & URL Structure

- New App Router segment: `/[tenantSlug]/...` wrapping all existing tenant pages.
  - `base-url/dine/attendance`
  - `base-url/mallika/attendance`
  - `base-url/dine/dashboard`, `base-url/dine/staff`, etc.
- `/login` remains a **single, common login page** (not per-tenant).
- On successful login:
  1. Resolve user → role + tenant.
  2. If Super Admin → redirect to `base-url/super-admin/dashboard` (platform-level, cross-tenant view).
  3. If tenant user → redirect to `base-url/{tenantSlug}/dashboard`, with role-based UI restrictions applied client- and server-side.
- Route guard middleware must verify: (a) JWT valid, (b) `tenantSlug` in URL matches the JWT's `tenant_id`, (c) role has permission for that route. Prevent a Mallika Textile manager from ever loading `/dine/*` by manually editing the URL.
- 404/redirect handling for unknown or suspended tenant slugs.

---

## 6. Branding & Media Handling

### 6.1 Logo
- Fixed aspect ratio (recommend **1:1**, e.g. 512×512 source) with client-side crop/preview before upload.
- Server-side validation: file type (`png`, `jpg`, `webp`, `svg` optional), max file size (e.g. 2MB), dimension check, and re-encode/optimize (e.g. via `sharp`) to a standard delivery size (e.g. 256×256 + 64×64 thumbnail) for performance.
- Store as `tenants/{tenantId}/logo.webp` — deterministic path so re-upload **overwrites/replaces** the existing file (with cache-busting query param or hash suffix + DB pointer update).

### 6.2 Additional Branded Images (optional, one-by-one upload)
- Examples: splash/loader image, login background, favicon.
- Each image type has its own fixed ratio/format/size spec (e.g. splash = 9:16, favicon = 1:1 32×32).
- Same pattern: validate → optimize → save with deterministic pattern name (`tenants/{tenantId}/splash.webp`) → replace on re-upload.
- Store references in a `tenant_assets` table: `tenant_id`, `asset_type` (`logo`, `splash`, `favicon`, ...), `url`, `updated_at` — rather than hardcoding columns, so new asset types can be added later without a schema change.

### 6.3 Fallback (No Logo Uploaded)
- If no logo/asset is uploaded, dashboard renders a generated avatar: **brand name's first letter** on the tenant's primary theme color (simple deterministic SVG/CSS component) for both the main logo slot and the loading/splash screen.

---

## 7. Audit Logs

- Every audit log entry already carries (or must be extended to carry) `tenant_id`, `actor_user_id`, `action`, `entity`, `entity_id`, `before`/`after` diff (JSON), `created_at`.
- Two audit views:
  - **Tenant-scoped view**: each tenant's Admin sees only their own tenant's audit trail (existing manual-attendance-edit auditing extends here).
  - **Super Admin view**: filterable across all tenants, with a tenant picker/filter, for platform-level oversight.

---

## 8. Super Admin Dashboard (Platform-Level, Cross-Tenant)

Super Admin **does not** need day-to-day attendance/tracking visibility — their dashboard is about **oversight and analytics**, not operations.

### 8.1 Tenant List View
- Table/grid of all tenants showing: brand logo/initial, name, unique URL/slug, status (Active/Suspended/Trial), staff count, today's activity summary (e.g. check-ins today), last activity timestamp, created date.
- Quick actions: edit tenant, suspend/activate, view audit log, view analytics.

### 8.2 Cross-Tenant Analytics
- Aggregate, non-operational metrics: total tenants, total active staff platform-wide, tenant growth over time, per-tenant activity trend charts (e.g. attendance volume trend, not individual records), login/session anomalies.
- No requirement to expose granular per-staff attendance rows to Super Admin — only rolled-up analytics per tenant.

### 8.3 Role & Permission Console
- CRUD roles + permission matrix editor (§3.1).

### 8.4 Global Settings Console
- Edit platform default settings (§4.2 tier 1).

---

## 9. Database Schema Changes (Additive)

New/modified tables:
```
tenants              (id, name, brand_name, slug, mobile, address, theme_primary, theme_secondary, status, created_at, updated_at)
tenant_assets         (id, tenant_id, asset_type, url, updated_at)
tenant_features       (id, tenant_id, feature_key, enabled)
roles                 (id, tenant_id NULLABLE, name, description, is_system_role, created_by, created_at, updated_at)
permissions           (id, key, label, category)
role_permissions      (role_id, permission_id)
system_settings_defaults (key, value)
system_settings       (id, tenant_id, key, value)   -- overrides
audit_logs            (+ tenant_id column added)
users                 (+ tenant_id NULLABLE, + role_id FK replacing old enum role)
staff                 (+ tenant_id NOT NULL)
sections              (+ tenant_id NOT NULL)
shifts                (+ tenant_id NOT NULL)
attendance            (+ tenant_id NOT NULL)
attendance_logs       (+ tenant_id NOT NULL)
holidays              (+ tenant_id NOT NULL)
```
Migration plan: backfill all existing rows with the "Dine n Me" tenant's new `tenant_id`; seed default `roles`/`permissions` matching current Admin/Manager behavior so no access regresses.

---

## 10. API Changes

All existing endpoints gain tenant scoping (via JWT claim, not client-supplied `tenant_id`, to prevent spoofing):
```
POST   /api/auth/login                       (common login, resolves tenant + role)
POST   /api/auth/change-password

# Super Admin only
POST   /api/tenants
GET    /api/tenants
PUT    /api/tenants/:id
POST   /api/tenants/:id/assets                (logo/splash/favicon upload)
GET    /api/tenants/:id/analytics
GET    /api/tenants/:id/audit-logs
POST   /api/roles
GET    /api/roles
PUT    /api/roles/:id
GET    /api/permissions
PUT    /api/settings/defaults

# Tenant-scoped (existing endpoints, now tenant-middleware wrapped)
GET    /api/:tenantSlug/staff
POST   /api/:tenantSlug/staff
...
GET    /api/:tenantSlug/attendance/reports
PUT    /api/:tenantSlug/settings                (only allowed overrides Super Admin has enabled)
GET    /api/:tenantSlug/audit-logs
```

---

## 11. Pages (New/Updated)

```
/login                                  (common)
/super-admin/dashboard
/super-admin/tenants
/super-admin/tenants/new
/super-admin/tenants/[id]
/super-admin/roles
/super-admin/settings
/super-admin/audit-logs

/[tenantSlug]/dashboard                 (existing pages, now nested under tenant slug)
/[tenantSlug]/staff
/[tenantSlug]/staff/new
/[tenantSlug]/staff/edit
/[tenantSlug]/staff/[id]
/[tenantSlug]/attendance
/[tenantSlug]/attendance/manual
/[tenantSlug]/attendance/reports
/[tenantSlug]/settings                  (only fields Super Admin has delegated)
/[tenantSlug]/profile
```

---

## 12. Non-Functional Requirements
- Zero data leakage across tenants — enforced at query layer, not just UI.
- Backward compatibility: existing "Dine n Me" data must migrate cleanly with no downtime requirement beyond a maintenance window.
- Image processing must not block the request thread (queue or async optimize if needed).
- Theme application should be CSS-variable driven so no rebuild is needed per tenant.
- Super Admin actions (tenant create/suspend, role edit) must all be audit-logged.

---

## 13. AI Build Prompt (paste into your build agent)

> You are extending an existing, production Next.js App Router + TypeScript + Tailwind + Drizzle ORM + MySQL QR attendance system (currently single-tenant, live for "Dine n Me") into a **multi-tenant SaaS platform**. Do not rewrite existing working modules — add tenant scoping to them.
>
> Requirements:
> 1. Add a `tenants` table and `tenant_id` foreign keys (with indexes) to every tenant-owned table (`users`, `staff`, `sections`, `shifts`, `attendance`, `attendance_logs`, `audit_logs`, `holidays`, `system_settings`). Write a migration that backfills existing rows under a single seeded "Dine n Me" tenant.
> 2. Replace the hardcoded role enum with dynamic `roles` + `permissions` + `role_permissions` tables. Seed default Admin/Manager/Super Admin roles with permissions matching current behavior. Build a Super Admin UI to create/edit roles via a permission-matrix checkbox grid.
> 3. Build tenant CRUD (Super Admin only): org name, brand name, unique slug, mobile, address, theme colors, status. Enforce slug uniqueness and URL-safety.
> 4. Build a `tenant_assets` table + upload flow for logo and optional additional branded images (e.g. splash screen), each with fixed aspect ratio/format/size validation, server-side optimization (e.g. `sharp`), and deterministic storage paths so re-upload replaces the old file. If no logo is uploaded, render a generated first-letter avatar using the tenant's brand color as fallback everywhere a logo would show.
> 5. Implement a two-tier settings system: global defaults editable by Super Admin, with per-tenant overrides (JWT expiry, min checkout gap, timezone, QR expiry, grace minutes) and per-role session token validity.
> 6. Restructure routing under `/[tenantSlug]/...` for all tenant-facing pages, keep `/login` common, and add middleware that validates the JWT's tenant/role against the requested `tenantSlug` and blocks cross-tenant access. After login, redirect Super Admin to `/super-admin/dashboard` and tenant users to `/{tenantSlug}/dashboard`.
> 7. Build a Super Admin dashboard: list of all tenants with slug, status, staff count, today's activity summary, and last activity — plus cross-tenant rolled-up analytics (no individual attendance record access needed for Super Admin).
> 8. Extend audit logging with `tenant_id`; build a tenant-scoped audit log view for tenant Admins and a cross-tenant filterable view for Super Admin.
> 9. Apply tenant theme colors via CSS variables at the layout level so branding switches per tenant without a rebuild.
> 10. Preserve all existing single-tenant functionality (QR scan, check-in/out rules, manual attendance, reports, exports) — just make every query tenant-scoped through a shared `withTenant()` query helper instead of scattering `where tenant_id = ...` manually.
>
> Deliver this as incremental, reviewable migrations and PRs, not a single monolithic rewrite.

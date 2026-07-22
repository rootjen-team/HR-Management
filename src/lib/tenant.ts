import { eq } from "drizzle-orm";
import { db } from "@/db";
import { tenants } from "@/db/schema";

export type TenantStatus = "active" | "suspended" | "trial";

export interface TenantRecord {
  id: string;
  name: string;
  brandName: string;
  slug: string;
  mobile: string | null;
  address: string | null;
  themePrimary: string;
  themeSecondary: string;
  status: TenantStatus;
  employeeNoPrefix: string;
}

export { isValidSlug, normalizeSlug } from "./slug";

const slugCache = new Map<string, { tenant: TenantRecord; loadedAt: number }>();
const idCache = new Map<string, { tenant: TenantRecord; loadedAt: number }>();
const CACHE_TTL_MS = 30_000;

function isFresh(loadedAt: number) {
  return Date.now() - loadedAt < CACHE_TTL_MS;
}

function toRecord(row: typeof tenants.$inferSelect): TenantRecord {
  return {
    id: row.id,
    name: row.name,
    brandName: row.brandName,
    slug: row.slug,
    mobile: row.mobile,
    address: row.address,
    themePrimary: row.themePrimary,
    themeSecondary: row.themeSecondary,
    status: row.status,
    employeeNoPrefix: row.employeeNoPrefix,
  };
}

export function invalidateTenantCache(slugOrId?: string) {
  if (!slugOrId) {
    slugCache.clear();
    idCache.clear();
    return;
  }
  for (const [key, value] of slugCache) {
    if (key === slugOrId || value.tenant.id === slugOrId) slugCache.delete(key);
  }
  for (const [key, value] of idCache) {
    if (key === slugOrId || value.tenant.slug === slugOrId) idCache.delete(key);
  }
}

export async function getTenantBySlug(slug: string): Promise<TenantRecord | null> {
  const cached = slugCache.get(slug);
  if (cached && isFresh(cached.loadedAt)) return cached.tenant;

  const rows = await db.select().from(tenants).where(eq(tenants.slug, slug)).limit(1);
  if (rows.length === 0) return null;

  const tenant = toRecord(rows[0]);
  slugCache.set(slug, { tenant, loadedAt: Date.now() });
  idCache.set(tenant.id, { tenant, loadedAt: Date.now() });
  return tenant;
}

export async function getTenantById(id: string): Promise<TenantRecord | null> {
  const cached = idCache.get(id);
  if (cached && isFresh(cached.loadedAt)) return cached.tenant;

  const rows = await db.select().from(tenants).where(eq(tenants.id, id)).limit(1);
  if (rows.length === 0) return null;

  const tenant = toRecord(rows[0]);
  slugCache.set(tenant.slug, { tenant, loadedAt: Date.now() });
  idCache.set(tenant.id, { tenant, loadedAt: Date.now() });
  return tenant;
}

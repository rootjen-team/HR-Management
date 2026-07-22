import { db } from "@/db";
import { systemSettings, systemSettingsDefaults } from "@/db/schema";
import { and, eq } from "drizzle-orm";

/**
 * Operational settings each tenant owns a copy of. Everything else lives
 * elsewhere: branding on the tenant record, session expiry on roles.
 */
export const OPERATIONAL_SETTING_KEYS = [
  "timezone",
  "minimum_checkout_gap_value",
  "minimum_checkout_gap_unit",
  "grace_minutes",
] as const;

export type OperationalSettingKey = (typeof OPERATIONAL_SETTING_KEYS)[number];

/** Code fallbacks used when the platform defaults table has not been seeded. */
export const OPERATIONAL_SETTING_FALLBACKS: Record<OperationalSettingKey, string> = {
  timezone: "Asia/Colombo",
  minimum_checkout_gap_value: "1",
  minimum_checkout_gap_unit: "hours",
  grace_minutes: "15",
};

/** Cache keyed by `${tenantId ?? "platform"}:${key}` */
const cache = new Map<string, string>();

function cacheKey(tenantId: string | null | undefined, key: string) {
  return `${tenantId ?? "platform"}:${key}`;
}

export async function getPlatformDefault(key: string, defaultValue: string = ""): Promise<string> {
  const ck = cacheKey(null, key);
  if (cache.has(ck)) return cache.get(ck)!;

  const result = await db
    .select()
    .from(systemSettingsDefaults)
    .where(eq(systemSettingsDefaults.key, key))
    .limit(1);

  const value = result.length > 0 ? result[0].value : defaultValue;
  cache.set(ck, value);
  return value;
}

/**
 * Two-tier settings resolver: platform defaults → per-tenant overrides.
 * When tenantId is null/undefined, returns platform default only.
 */
export async function getSetting(
  key: string,
  defaultValue: string = "",
  tenantId?: string | null
): Promise<string> {
  if (tenantId) {
    const ck = cacheKey(tenantId, key);
    if (cache.has(ck)) return cache.get(ck)!;

    const result = await db
      .select()
      .from(systemSettings)
      .where(and(eq(systemSettings.tenantId, tenantId), eq(systemSettings.key, key)))
      .limit(1);

    if (result.length > 0) {
      cache.set(ck, result[0].value);
      return result[0].value;
    }
  }

  return getPlatformDefault(key, defaultValue);
}

export async function getMinimumCheckoutGapMinutes(tenantId?: string | null): Promise<number> {
  const value = await getSetting("minimum_checkout_gap_value", "", tenantId);
  const unit = await getSetting("minimum_checkout_gap_unit", "", tenantId);

  if (value && unit) {
    const num = parseFloat(value) || 0;
    return unit === "hours" ? num * 60 : num;
  }

  const legacyHours = await getSetting("minimum_checkout_gap_hours", "1", tenantId);
  return (parseFloat(legacyHours) || 1) * 60;
}

export async function getMinimumCheckoutGapHours(tenantId?: string | null): Promise<number> {
  const minutes = await getMinimumCheckoutGapMinutes(tenantId);
  return minutes / 60;
}

export async function getCompanyName(tenantId?: string | null): Promise<string> {
  return getSetting("company_name", "Attendance Tracker", tenantId);
}

export function clearSettingsCache(tenantId?: string | null) {
  if (tenantId === undefined) {
    cache.clear();
    return;
  }
  const prefix = `${tenantId ?? "platform"}:`;
  for (const key of cache.keys()) {
    if (key.startsWith(prefix)) cache.delete(key);
  }
}

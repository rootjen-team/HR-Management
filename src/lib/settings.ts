import { db } from "@/db";
import { systemSettings } from "@/db/schema";
import { eq } from "drizzle-orm";

const cache = new Map<string, string>();

export async function getSetting(key: string, defaultValue: string = ""): Promise<string> {
  if (cache.has(key)) return cache.get(key)!;

  const result = await db
    .select()
    .from(systemSettings)
    .where(eq(systemSettings.key, key))
    .limit(1);

  const value = result.length > 0 ? result[0].value : defaultValue;
  cache.set(key, value);
  return value;
}

export async function getMinimumCheckoutGapMinutes(): Promise<number> {
  const value = await getSetting("minimum_checkout_gap_value", "");
  const unit = await getSetting("minimum_checkout_gap_unit", "");

  if (value && unit) {
    const num = parseFloat(value) || 0;
    return unit === "hours" ? num * 60 : num;
  }

  const legacyHours = await getSetting("minimum_checkout_gap_hours", "1");
  return (parseFloat(legacyHours) || 1) * 60;
}

export async function getMinimumCheckoutGapHours(): Promise<number> {
  const minutes = await getMinimumCheckoutGapMinutes();
  return minutes / 60;
}

export async function getCompanyName(): Promise<string> {
  return getSetting("company_name", "Dine n Me");
}

export async function getJwtExpiryDays(): Promise<number> {
  const value = await getSetting("jwt_expiry_days", "30");
  return parseInt(value, 10) || 30;
}

export function clearSettingsCache() {
  cache.clear();
}

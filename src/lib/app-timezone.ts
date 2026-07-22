import { getSetting, clearSettingsCache } from "@/lib/settings";
import { DEFAULT_TIMEZONE } from "@/lib/timezone-utils";

/** Cache keyed by tenantId (or "platform") */
const timezoneCache = new Map<string, string>();

export async function getAppTimezone(tenantId?: string | null): Promise<string> {
  const key = tenantId ?? "platform";
  if (timezoneCache.has(key)) return timezoneCache.get(key)!;

  const tz =
    (await getSetting("timezone", DEFAULT_TIMEZONE, tenantId)) || DEFAULT_TIMEZONE;
  timezoneCache.set(key, tz);
  return tz;
}

export function clearTimezoneCache(tenantId?: string | null) {
  if (tenantId === undefined) {
    timezoneCache.clear();
  } else {
    timezoneCache.delete(tenantId ?? "platform");
  }
  clearSettingsCache(tenantId);
}

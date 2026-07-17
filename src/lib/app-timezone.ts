import { getSetting } from "@/lib/settings";
import { DEFAULT_TIMEZONE } from "@/lib/timezone-utils";

let cachedTimezone: string | null = null;

export async function getAppTimezone(): Promise<string> {
  if (cachedTimezone) return cachedTimezone;
  cachedTimezone = (await getSetting("timezone", DEFAULT_TIMEZONE)) || DEFAULT_TIMEZONE;
  return cachedTimezone;
}

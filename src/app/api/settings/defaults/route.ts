import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { systemSettingsDefaults } from "@/db/schema";
import {
  getAuthFromRequest,
  requireAuth,
  isSuperAdmin,
  createAuditLog,
} from "@/lib/api-utils";
import {
  clearSettingsCache,
  OPERATIONAL_SETTING_KEYS,
  OPERATIONAL_SETTING_FALLBACKS,
} from "@/lib/settings";
import { clearTimezoneCache } from "@/lib/app-timezone";

export async function GET(request: NextRequest) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !isSuperAdmin(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const rows = await db.select().from(systemSettingsDefaults);
  const stored = new Map(rows.map((r) => [r.key, r.value]));
  const map: Record<string, string> = {};
  for (const key of OPERATIONAL_SETTING_KEYS) {
    map[key] = stored.get(key) ?? OPERATIONAL_SETTING_FALLBACKS[key];
  }
  return NextResponse.json(map);
}

const putSchema = z.object({
  timezone: z.string().min(1),
  minimum_checkout_gap_value: z.coerce.number().min(0),
  minimum_checkout_gap_unit: z.enum(["minutes", "hours"]),
  grace_minutes: z.coerce.number().min(0),
});

export async function PUT(request: NextRequest) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !isSuperAdmin(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = putSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }

  for (const [key, value] of Object.entries(parsed.data)) {
    const existing = await db
      .select()
      .from(systemSettingsDefaults)
      .where(eq(systemSettingsDefaults.key, key))
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(systemSettingsDefaults)
        .set({ value: String(value), updatedAt: new Date() })
        .where(eq(systemSettingsDefaults.key, key));
    } else {
      await db.insert(systemSettingsDefaults).values({
        key,
        value: String(value),
        updatedAt: new Date(),
      });
    }
  }

  clearSettingsCache(null);
  clearTimezoneCache(null);

  await createAuditLog(
    user.userId,
    "update_defaults",
    "system_settings_defaults",
    undefined,
    JSON.stringify(parsed.data),
    undefined,
    { after: parsed.data }
  );

  return NextResponse.json({ success: true });
}

import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { systemSettings } from "@/db/schema";
import { getAuthFromRequest, requireAuth, requirePermission, requireAnyPermission, createAuditLog } from "@/lib/api-utils";
import { settingsSchema } from "@/lib/validations";
import { clearSettingsCache } from "@/lib/settings";

export async function GET(request: NextRequest) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !requirePermission(user, "settings:view")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const settings = await db.select().from(systemSettings);
  const settingsMap: Record<string, string> = {};
  settings.forEach((s) => {
    settingsMap[s.key] = s.value;
  });
  return NextResponse.json(settingsMap);
}

export async function PUT(request: NextRequest) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !requirePermission(user, "settings:edit")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = settingsSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  for (const [key, value] of Object.entries(parsed.data)) {
    const existing = await db
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.key, key))
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(systemSettings)
        .set({ value: String(value) })
        .where(eq(systemSettings.key, key));
    } else {
      await db.insert(systemSettings).values({ key, value: String(value), updatedAt: new Date() });
    }
  }

  clearSettingsCache();

  await createAuditLog(user.userId, "update_settings", "system_settings", undefined, JSON.stringify(parsed.data));

  return NextResponse.json({ success: true });
}

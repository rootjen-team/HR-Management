import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { shifts } from "@/db/schema";
import { getAuthFromRequest, requireAuth, requireAnyPermission } from "@/lib/api-utils";

export async function GET(request: NextRequest) {
  const user = await getAuthFromRequest(request);
  if (
    !requireAuth(user) ||
    !requireAnyPermission(user, ["staff:view", "staff:create", "staff:edit"])
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const shiftsList = await db.select().from(shifts).orderBy(shifts.name);
  return NextResponse.json(shiftsList);
}

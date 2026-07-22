import { NextRequest, NextResponse } from "next/server";
import { eq, sql, and } from "drizzle-orm";
import { db } from "@/db";
import { staff, attendance, attendanceLogs, tenants } from "@/db/schema";
import {
  getAuthFromRequest,
  requireAuth,
  isSuperAdmin,
} from "@/lib/api-utils";
import { getTodayDate, parseDateString } from "@/lib/utils";

/**
 * Aggregated analytics only — no individual attendance rows.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !isSuperAdmin(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const tenantRows = await db.select().from(tenants).where(eq(tenants.id, id)).limit(1);
  if (tenantRows.length === 0) {
    return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
  }

  const today = getTodayDate();

  const [staffCount] = await db
    .select({ count: sql<number>`count(*)` })
    .from(staff)
    .where(and(eq(staff.tenantId, id), eq(staff.status, "active")));

  const [checkInsToday] = await db
    .select({ count: sql<number>`count(*)` })
    .from(attendance)
    .where(
      and(
        eq(attendance.tenantId, id),
        eq(attendance.date, parseDateString(today)),
        sql`${attendance.checkIn} IS NOT NULL`
      )
    );

  const volumeTrend = await db
    .select({
      date: attendance.date,
      checkIns: sql<number>`SUM(CASE WHEN ${attendance.checkIn} IS NOT NULL THEN 1 ELSE 0 END)`,
    })
    .from(attendance)
    .where(eq(attendance.tenantId, id))
    .groupBy(attendance.date)
    .orderBy(sql`${attendance.date} DESC`)
    .limit(30);

  const [lastActivity] = await db
    .select({ at: sql<string | null>`MAX(${attendanceLogs.createdAt})` })
    .from(attendanceLogs)
    .where(eq(attendanceLogs.tenantId, id));

  return NextResponse.json({
    tenantId: id,
    slug: tenantRows[0].slug,
    brandName: tenantRows[0].brandName,
    status: tenantRows[0].status,
    staffCount: Number(staffCount.count),
    checkInsToday: Number(checkInsToday.count),
    lastActivity: lastActivity?.at ?? null,
    volumeTrend: volumeTrend.reverse(),
  });
}

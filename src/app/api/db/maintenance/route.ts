import { NextRequest, NextResponse } from "next/server";
import {
  getAuthFromRequest,
  requireAuth,
  isSuperAdmin,
  createAuditLog,
} from "@/lib/api-utils";
import { clearAuditLogs } from "@/db/maintenance";

export async function POST(request: NextRequest) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !isSuperAdmin(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  if (body.action !== "clear_audit_logs") {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  const result = await clearAuditLogs();

  await createAuditLog(
    user.userId,
    "clear_audit_logs",
    "audit_logs",
    undefined,
    `Cleared ${result.cleared} audit log rows`
  );

  return NextResponse.json(result);
}

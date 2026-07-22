import { NextResponse } from "next/server";
import { PERMISSION_CATALOG, PERMISSION_GROUPS } from "@/lib/permissions";
import { getAuthFromRequest, requireAuth, isSuperAdmin } from "@/lib/api-utils";

export async function GET(request: Request) {
  const user = await getAuthFromRequest(request as import("next/server").NextRequest);
  if (!requireAuth(user) || !isSuperAdmin(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json({
    catalog: PERMISSION_CATALOG,
    groups: PERMISSION_GROUPS,
  });
}

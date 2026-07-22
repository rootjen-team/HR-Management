import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { sections } from "@/db/schema";
import {
  getAuthFromRequest,
  requireAuth,
  requirePermission,
  requireAnyPermission,
  createAuditLog,
} from "@/lib/api-utils";
import { sectionSchema } from "@/lib/validations";
import { withTenant } from "@/lib/with-tenant";
import { loadTenantForRequest } from "@/lib/api-tenant";

export async function GET(request: NextRequest) {
  const user = await getAuthFromRequest(request);
  if (
    !requireAuth(user) ||
    !(await requireAnyPermission(user, ["sections:view", "staff:view"]))
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const tenantResult = await loadTenantForRequest(request, user);
  if ("error" in tenantResult) return tenantResult.error;
  const { tenant } = tenantResult;

  const sectionsList = await db
    .select()
    .from(sections)
    .where(withTenant(tenant.id, sections.tenantId))
    .orderBy(sections.name);
  return NextResponse.json(sectionsList);
}

export async function POST(request: NextRequest) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !(await requirePermission(user, "sections:create"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const tenantResult = await loadTenantForRequest(request, user);
  if ("error" in tenantResult) return tenantResult.error;
  const { tenant } = tenantResult;

  const body = await request.json();
  const parsed = sectionSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const result = await db.insert(sections).values({ ...parsed.data, tenantId: tenant.id });

  await createAuditLog(
    user.userId,
    "create",
    "section",
    String(result[0].insertId),
    `Created section: ${parsed.data.name}`,
    undefined,
    { tenantId: tenant.id }
  );

  return NextResponse.json({ id: result[0].insertId }, { status: 201 });
}

export async function PUT(request: NextRequest) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !(await requirePermission(user, "sections:edit"))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const tenantResult = await loadTenantForRequest(request, user);
  if ("error" in tenantResult) return tenantResult.error;
  const { tenant } = tenantResult;

  const body = await request.json();
  const { id, ...data } = body;
  const parsed = sectionSchema.safeParse(data);

  if (!parsed.success || !id) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }

  await db
    .update(sections)
    .set(parsed.data)
    .where(withTenant(tenant.id, sections.tenantId, eq(sections.id, id)));

  await createAuditLog(
    user.userId,
    "update",
    "section",
    String(id),
    `Updated section: ${parsed.data.name}`,
    undefined,
    { tenantId: tenant.id }
  );

  return NextResponse.json({ success: true });
}

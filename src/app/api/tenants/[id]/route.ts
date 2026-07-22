import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { tenants } from "@/db/schema";
import {
  getAuthFromRequest,
  requireAuth,
  isSuperAdmin,
  createAuditLog,
} from "@/lib/api-utils";
import { invalidateTenantCache, isValidSlug, normalizeSlug } from "@/lib/tenant";
import { getTenantBranding } from "@/lib/tenant-assets";

const updateSchema = z.object({
  name: z.string().min(1).optional(),
  brandName: z.string().min(1).optional(),
  slug: z.string().min(2).max(50).optional(),
  mobile: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  themePrimary: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  themeSecondary: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  status: z.enum(["active", "suspended", "trial"]).optional(),
  employeeNoPrefix: z.string().min(2).max(20).optional(),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !isSuperAdmin(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const branding = await getTenantBranding(id);
  if (!branding) {
    return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
  }
  return NextResponse.json(branding);
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !isSuperAdmin(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const existing = await db.select().from(tenants).where(eq(tenants.id, id)).limit(1);
  if (existing.length === 0) {
    return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
  }

  const body = await request.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = { ...parsed.data };
  if (data.slug) {
    data.slug = normalizeSlug(data.slug);
    if (!isValidSlug(data.slug)) {
      return NextResponse.json({ error: "Invalid slug" }, { status: 400 });
    }
    // Slug immutable after go-live unless explicitly same
    if (data.slug !== existing[0].slug && existing[0].status === "active") {
      return NextResponse.json(
        { error: "Slug cannot be changed after tenant is active. Suspend first or contact support." },
        { status: 400 }
      );
    }
    const clash = await db.select().from(tenants).where(eq(tenants.slug, data.slug)).limit(1);
    if (clash.length > 0 && clash[0].id !== id) {
      return NextResponse.json({ error: "Slug already in use" }, { status: 409 });
    }
  }

  await db.update(tenants).set(data).where(eq(tenants.id, id));
  invalidateTenantCache(id);
  invalidateTenantCache(existing[0].slug);

  await createAuditLog(
    user.userId,
    "update_tenant",
    "tenant",
    id,
    `Updated tenant ${existing[0].slug}`,
    undefined,
    { tenantId: id, before: existing[0], after: data }
  );

  return NextResponse.json({ success: true });
}

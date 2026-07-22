import { NextRequest, NextResponse } from "next/server";
import {
  getAuthFromRequest,
  requireAuth,
  isSuperAdmin,
  createAuditLog,
} from "@/lib/api-utils";
import { getTenantById } from "@/lib/tenant";
import { optimizeAndStoreAsset, type AssetType } from "@/lib/tenant-assets";
import { invalidateTenantCache } from "@/lib/tenant";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getAuthFromRequest(request);
  if (!requireAuth(user) || !isSuperAdmin(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const tenant = await getTenantById(id);
  if (!tenant) {
    return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
  }

  const form = await request.formData();
  const file = form.get("file");
  const assetType = String(form.get("assetType") || "logo") as AssetType;

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "file is required" }, { status: 400 });
  }
  if (!["logo", "splash", "favicon"].includes(assetType)) {
    return NextResponse.json({ error: "Invalid assetType" }, { status: 400 });
  }

  try {
    const result = await optimizeAndStoreAsset(id, assetType, file);
    invalidateTenantCache(id);

    await createAuditLog(
      user.userId,
      "upload_asset",
      "tenant_asset",
      id,
      `Uploaded ${assetType} for ${tenant.slug}`,
      undefined,
      { tenantId: id, after: result }
    );

    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Upload failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { tenantAssets, tenants } from "@/db/schema";
import { assetObjectKey, saveAsset } from "@/lib/storage";

export type AssetType = "logo" | "splash" | "favicon";

const MAX_BYTES = 2 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/jpg", "image/webp"]);

export async function optimizeAndStoreAsset(
  tenantId: string,
  assetType: AssetType,
  file: File
): Promise<{ url: string; thumbUrl?: string }> {
  if (!ALLOWED_TYPES.has(file.type) && !file.name.match(/\.(png|jpe?g|webp)$/i)) {
    throw new Error("Invalid file type. Use PNG, JPG, or WebP.");
  }
  if (file.size > MAX_BYTES) {
    throw new Error("File too large. Maximum size is 2MB.");
  }

  const input = Buffer.from(await file.arrayBuffer());
  let sharp: typeof import("sharp");
  try {
    sharp = (await import("sharp")).default as unknown as typeof import("sharp");
  } catch {
    throw new Error("Image processing is unavailable (sharp not installed)");
  }

  let mainBuffer: Buffer;
  let thumbBuffer: Buffer | undefined;

  if (assetType === "logo") {
    mainBuffer = await sharp(input)
      .resize(256, 256, { fit: "cover" })
      .webp({ quality: 85 })
      .toBuffer();
    thumbBuffer = await sharp(input)
      .resize(64, 64, { fit: "cover" })
      .webp({ quality: 80 })
      .toBuffer();
  } else if (assetType === "splash") {
    mainBuffer = await sharp(input)
      .resize({ width: 1080, withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer();
  } else {
    mainBuffer = await sharp(input)
      .resize(32, 32, { fit: "cover" })
      .webp({ quality: 90 })
      .toBuffer();
  }

  const key = assetObjectKey(tenantId, assetType);
  const url = await saveAsset(key, mainBuffer);
  let thumbUrl: string | undefined;
  if (thumbBuffer) {
    const thumbKey = assetObjectKey(tenantId, assetType, "64");
    thumbUrl = await saveAsset(thumbKey, thumbBuffer);
  }

  // Cache-bust query
  const versionedUrl = `${url}?v=${Date.now()}`;

  const existing = await db
    .select()
    .from(tenantAssets)
    .where(and(eq(tenantAssets.tenantId, tenantId), eq(tenantAssets.assetType, assetType)))
    .limit(1);

  if (existing.length > 0) {
    await db
      .update(tenantAssets)
      .set({ url: versionedUrl, updatedAt: new Date() })
      .where(eq(tenantAssets.id, existing[0].id));
  } else {
    await db.insert(tenantAssets).values({
      tenantId,
      assetType,
      url: versionedUrl,
      updatedAt: new Date(),
    });
  }

  return { url: versionedUrl, thumbUrl };
}

export async function getTenantBranding(tenantId: string) {
  const tenantRows = await db.select().from(tenants).where(eq(tenants.id, tenantId)).limit(1);
  if (tenantRows.length === 0) return null;

  const assets = await db
    .select()
    .from(tenantAssets)
    .where(eq(tenantAssets.tenantId, tenantId));

  const byType = Object.fromEntries(assets.map((a) => [a.assetType, a.url]));

  return {
    id: tenantRows[0].id,
    name: tenantRows[0].name,
    brandName: tenantRows[0].brandName,
    slug: tenantRows[0].slug,
    themePrimary: tenantRows[0].themePrimary,
    themeSecondary: tenantRows[0].themeSecondary,
    status: tenantRows[0].status,
    logoUrl: byType.logo ?? null,
    splashUrl: byType.splash ?? null,
    faviconUrl: byType.favicon ?? null,
  };
}

export async function getTenantBrandingBySlug(slug: string) {
  const tenantRows = await db.select().from(tenants).where(eq(tenants.slug, slug)).limit(1);
  if (tenantRows.length === 0) return null;
  return getTenantBranding(tenantRows[0].id);
}

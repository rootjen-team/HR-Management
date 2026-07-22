import { NextRequest, NextResponse } from "next/server";
import { getTenantBrandingBySlug } from "@/lib/tenant-assets";

export async function GET(request: NextRequest) {
  const slug = new URL(request.url).searchParams.get("slug");
  if (!slug) {
    return NextResponse.json({ error: "slug is required" }, { status: 400 });
  }

  const branding = await getTenantBrandingBySlug(slug);
  if (!branding || branding.status === "suspended") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({
    brandName: branding.brandName,
    themePrimary: branding.themePrimary,
    themeSecondary: branding.themeSecondary,
    logoUrl: branding.logoUrl,
    splashUrl: branding.splashUrl,
    faviconUrl: branding.faviconUrl,
  });
}

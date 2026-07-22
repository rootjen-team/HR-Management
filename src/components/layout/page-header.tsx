"use client";

import Link from "next/link";
import { usePathname, useRouter, useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";
import { toRelativeTenantPath } from "@/lib/permissions";

const ROOT_RELATIVE = new Set([
  "/dashboard",
  "/staff",
  "/users",
  "/attendance",
  "/attendance/activity",
  "/attendance/reports/all",
  "/attendance/reports/individual",
  "/attendance/manual",
  "/settings",
  "/audit",
  "/permissions",
  "/profile",
]);

function resolveBack(
  relativePath: string,
  slug: string | null
): { href: string; label: string } | "history" | null {
  const p = (path: string) => (slug ? `/${slug}${path}` : path);

  if (ROOT_RELATIVE.has(relativePath)) return null;

  if (relativePath === "/staff/new") {
    return { href: p("/staff"), label: "Back to Staff" };
  }

  const staffEdit = relativePath.match(/^\/staff\/([^/]+)\/edit$/);
  if (staffEdit) {
    return { href: p(`/staff/${staffEdit[1]}`), label: "Back to QR" };
  }

  const staffDetail = relativePath.match(/^\/staff\/([^/]+)$/);
  if (staffDetail) {
    return { href: p("/staff"), label: "Back to Staff" };
  }

  return "history";
}

interface PageHeaderProps {
  title: string;
  description?: string;
  backHref?: string;
  backLabel?: string;
  showBack?: boolean;
  className?: string;
  children?: ReactNode;
}

export function PageHeader({
  title,
  description,
  backHref,
  backLabel = "Back",
  showBack,
  className,
  children,
}: PageHeaderProps) {
  const pathname = usePathname();
  const params = useParams();
  const router = useRouter();
  const slug = (params?.tenantSlug as string) || null;
  const relativePath = toRelativeTenantPath(pathname);

  const resolvedBack = backHref
    ? { href: backHref, label: backLabel }
    : resolveBack(relativePath, slug);

  const shouldShowBack =
    showBack ?? (resolvedBack !== null && resolvedBack !== undefined);

  const handleBack = () => {
    if (backHref) {
      router.push(backHref);
      return;
    }
    if (resolvedBack === "history") {
      router.back();
      return;
    }
    if (resolvedBack && typeof resolvedBack === "object") {
      router.push(resolvedBack.href);
    }
  };

  return (
    <div className={cn("flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between mb-6", className)}>
      <div className="space-y-1 min-w-0">
        {shouldShowBack && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="-ml-2 mb-1 h-8 px-2 text-muted-foreground"
            onClick={handleBack}
          >
            <ArrowLeft className="h-4 w-4 mr-1" />
            {resolvedBack && typeof resolvedBack === "object" ? resolvedBack.label : backLabel}
          </Button>
        )}
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2 shrink-0">{children}</div>}
    </div>
  );
}

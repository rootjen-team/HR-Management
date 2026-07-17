"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

const ROOT_PAGES = new Set([
  "/dashboard",
  "/staff",
  "/users",
  "/attendance",
  "/attendance/reports/today",
  "/attendance/reports/all",
  "/attendance/reports/individual",
  "/attendance/manual",
  "/settings",
  "/audit",
  "/permissions",
  "/profile",
]);

function resolveBack(pathname: string): { href: string; label: string } | "history" | null {
  if (ROOT_PAGES.has(pathname)) return null;

  if (pathname === "/staff/new") {
    return { href: "/staff", label: "Back to Staff" };
  }

  const staffEdit = pathname.match(/^\/staff\/([^/]+)\/edit$/);
  if (staffEdit) {
    return { href: `/staff/${staffEdit[1]}`, label: "Back to QR" };
  }

  const staffDetail = pathname.match(/^\/staff\/([^/]+)$/);
  if (staffDetail) {
    return { href: "/staff", label: "Back to Staff" };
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
  const router = useRouter();

  const resolvedBack = backHref
    ? { href: backHref, label: backLabel }
    : resolveBack(pathname);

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
    if (typeof resolvedBack === "object" && resolvedBack !== null) {
      router.push(resolvedBack.href);
    }
  };

  const backLinkHref =
    backHref ??
    (typeof resolvedBack === "object" && resolvedBack !== null ? resolvedBack.href : undefined);

  const backText = backHref
    ? backLabel
    : resolvedBack === "history"
      ? "Back"
      : typeof resolvedBack === "object" && resolvedBack !== null
        ? resolvedBack.label
        : "Back";

  return (
    <div className={cn("space-y-3", className)}>
      {shouldShowBack && (
        <div className="rounded-lg border bg-muted/40 p-2">
          {resolvedBack === "history" && !backHref ? (
            <Button variant="outline" size="sm" onClick={handleBack} className="shrink-0 bg-background">
              <ArrowLeft className="h-4 w-4 sm:mr-1.5" />
              <span>Back</span>
            </Button>
          ) : backLinkHref ? (
            <Button variant="outline" size="sm" asChild className="shrink-0 bg-background">
              <Link href={backLinkHref}>
                <ArrowLeft className="h-4 w-4 sm:mr-1.5" />
                <span>{backText}</span>
              </Link>
            </Button>
          ) : null}
        </div>
      )}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
          {description && (
            <p className="mt-1 text-sm text-muted-foreground sm:text-base">{description}</p>
          )}
        </div>
        {children && <div className="flex shrink-0 flex-col gap-2 sm:flex-row">{children}</div>}
      </div>
    </div>
  );
}

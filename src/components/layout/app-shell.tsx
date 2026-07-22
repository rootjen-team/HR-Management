"use client";

import { Sidebar } from "./sidebar";
import { useState } from "react";

interface Branding {
  brandName: string;
  themePrimary: string;
  logoUrl: string | null;
}

interface AppShellProps {
  user: {
    fullName: string;
    email: string;
    role: string;
    roleId?: number;
    tenantId?: string | null;
    tenantSlug?: string | null;
    permissions?: string[];
    isSuperAdmin?: boolean;
  };
  branding?: Branding | null;
  children: React.ReactNode;
}

export function AppShell({ user, branding, children }: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background">
      <Sidebar
        user={user}
        branding={branding}
        mobileOpen={mobileOpen}
        onMobileOpenChange={setMobileOpen}
      />
      <main className="lg:pl-64">
        <div className="container mx-auto p-4 sm:p-6">{children}</div>
      </main>
    </div>
  );
}

"use client";

import { useState } from "react";
import { Sidebar } from "./sidebar";
import type { RoleName } from "@/lib/permissions";

interface AppShellProps {
  user: {
    fullName: string;
    email: string;
    role: RoleName;
    permissions?: string[];
  };
  children: React.ReactNode;
}

export function AppShell({ user, children }: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background">
      <Sidebar user={user} mobileOpen={mobileOpen} onMobileOpenChange={setMobileOpen} />
      <div className="lg:pl-64">
        <main className="container mx-auto p-4 sm:p-6 lg:pt-6">{children}</main>
      </div>
    </div>
  );
}

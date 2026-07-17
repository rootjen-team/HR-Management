import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { AppShell } from "./app-shell";
import type { RoleName } from "@/lib/permissions";

export async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");

  const user = {
    fullName: session.fullName || session.email,
    email: session.email,
    role: session.role as RoleName,
    permissions: session.permissions?.length
      ? session.permissions
      : undefined,
  };

  return (
    <AppShell user={user}>{children}</AppShell>
  );
}

import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Sidebar } from "./sidebar";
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
    <div className="min-h-screen bg-background">
      <Sidebar user={user} />
      <main className="lg:pl-64">
        <div className="container mx-auto p-6 pt-16 lg:pt-6">{children}</div>
      </main>
    </div>
  );
}

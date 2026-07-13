import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Sidebar } from "./sidebar";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import type { RoleName } from "@/lib/permissions";

export async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");

  const userData = await db
    .select({ fullName: users.fullName, email: users.email })
    .from(users)
    .where(eq(users.id, session.userId))
    .limit(1);

  const user = {
    fullName: userData[0]?.fullName || session.email,
    email: session.email,
    role: session.role as RoleName,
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

import { db } from "@/db";
import { staff } from "@/db/schema";
import { like, desc } from "drizzle-orm";

export async function generateEmployeeNo(): Promise<string> {
  const result = await db
    .select({ employeeNo: staff.employeeNo })
    .from(staff)
    .where(like(staff.employeeNo, "DNME%"))
    .orderBy(desc(staff.employeeNo))
    .limit(1);

  if (result.length === 0) return "DNME001";

  const match = result[0].employeeNo.match(/DNME(\d+)/);
  const nextNum = match ? parseInt(match[1], 10) + 1 : 1;
  return `DNME${String(nextNum).padStart(3, "0")}`;
}

export function buildFullName(firstName: string, lastName: string): string {
  return `${firstName.trim()} ${lastName.trim()}`.trim();
}

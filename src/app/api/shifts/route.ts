import { NextResponse } from "next/server";
import { db } from "@/db";
import { shifts } from "@/db/schema";

export async function GET() {
  const shiftsList = await db.select().from(shifts).orderBy(shifts.name);
  return NextResponse.json(shiftsList);
}

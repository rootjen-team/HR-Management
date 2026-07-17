import "dotenv/config";
import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";
import { eq } from "drizzle-orm";
import { db } from "./index";
import {
  roles,
  users,
  sections,
  shifts,
  systemSettings,
} from "./schema";
import { seedDefaultPermissions } from "@/lib/permission-service";

async function seed() {
  console.log("Seeding database...");

  const roleData = [
    { name: "super_admin", description: "Super Administrator with full system access" },
    { name: "admin", description: "Administrator with staff and attendance management" },
    { name: "manager", description: "Manager with QR scan and today's attendance view" },
  ];

  for (const role of roleData) {
    const existing = await db.select().from(roles).where(eq(roles.name, role.name));
    if (existing.length === 0) {
      await db.insert(roles).values(role);
      console.log(`Created role: ${role.name}`);
    }
  }

  await seedDefaultPermissions();

  const allRoles = await db.select().from(roles);
  const superAdminRole = allRoles.find((r) => r.name === "super_admin");

  if (superAdminRole) {
    const existing = await db.select().from(users).where(eq(users.email, "hello.rootjen@gmail.com"));
    if (existing.length === 0) {
      const passwordHash = await bcrypt.hash("RJ@Dine-n-me#3", 12);
      await db.insert(users).values({
        id: uuidv4(),
        email: "hello.rootjen@gmail.com",
        passwordHash,
        fullName: "Super Admin",
        roleId: superAdminRole.id,
        mustChangePassword: false,
        isActive: true,
      });
      console.log("Created Super Admin user (hello.rootjen@gmail.com / RJ@Dine-n-me#3)");
    }
  }

  const sectionData = [
    { name: "Kitchen", description: "Kitchen department" },
    { name: "Service", description: "Front of house service" },
    { name: "Management", description: "Management team" },
  ];

  for (const section of sectionData) {
    const existing = await db.select().from(sections).where(eq(sections.name, section.name));
    if (existing.length === 0) {
      await db.insert(sections).values(section);
      console.log(`Created section: ${section.name}`);
    }
  }

  const shiftData = [
    {
      name: "Day Shift",
      startTime: "08:30:00",
      endTime: "22:00:00",
      gracePeriodMinutes: 15,
      lateThresholdMinutes: 30,
    },
    {
      name: "Extended Shift",
      startTime: "10:30:00",
      endTime: "20:30:00",
      gracePeriodMinutes: 15,
      lateThresholdMinutes: 30,
    },
    {
      name: "Night Shift",
      startTime: "10:30:00",
      endTime: "08:30:00",
      gracePeriodMinutes: 15,
      lateThresholdMinutes: 30,
    },
  ];

  for (const shift of shiftData) {
    const existing = await db.select().from(shifts).where(eq(shifts.name, shift.name));
    if (existing.length === 0) {
      await db.insert(shifts).values(shift);
      console.log(`Created shift: ${shift.name}`);
    }
  }

  const settingsData = [
    { key: "minimum_checkout_gap_value", value: "1" },
    { key: "minimum_checkout_gap_unit", value: "hours" },
    { key: "minimum_checkout_gap_hours", value: "1" },
    { key: "company_name", value: "Dine n Me" },
    { key: "timezone", value: "Asia/Colombo" },
    { key: "grace_minutes", value: "15" },
    { key: "qr_expiry_hours", value: "0" },
    { key: "jwt_expiry_days", value: "30" },
  ];

  for (const setting of settingsData) {
    const existing = await db.select().from(systemSettings).where(eq(systemSettings.key, setting.key));
    if (existing.length === 0) {
      await db.insert(systemSettings).values({ ...setting, updatedAt: new Date() });
      console.log(`Created setting: ${setting.key}`);
    }
  }

  console.log("Seeding complete!");
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});

import "dotenv/config";
import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";
import { eq, and, isNull } from "drizzle-orm";
import { db } from "./index";
import {
  roles,
  users,
  sections,
  shifts,
  systemSettings,
  systemSettingsDefaults,
  tenants,
} from "./schema";
import { seedDefaultPermissions, ensurePermissionCatalog } from "@/lib/permission-service";
import { PERMISSION_CATALOG, ROLES } from "@/lib/permissions";

const DINE_TENANT_SLUG = "dine";

async function seed() {
  console.log("Seeding database (multi-tenant)...");

  // 1. Permission catalog
  await ensurePermissionCatalog();
  console.log(`Ensured ${PERMISSION_CATALOG.length} permissions`);

  // 2. Dine n Me tenant
  let dineTenantId: string;
  const existingTenant = await db
    .select()
    .from(tenants)
    .where(eq(tenants.slug, DINE_TENANT_SLUG))
    .limit(1);

  if (existingTenant.length === 0) {
    dineTenantId = uuidv4();
    await db.insert(tenants).values({
      id: dineTenantId,
      name: "Dine n Me",
      brandName: "Dine n Me",
      slug: DINE_TENANT_SLUG,
      mobile: null,
      address: null,
      themePrimary: "#16a34a",
      themeSecondary: "#14532d",
      status: "active",
      employeeNoPrefix: "DNME",
    });
    console.log(`Created tenant: Dine n Me (${DINE_TENANT_SLUG})`);
  } else {
    dineTenantId = existingTenant[0].id;
    console.log(`Tenant already exists: ${DINE_TENANT_SLUG}`);
  }

  // 3. Roles — Super Admin (global) + Admin/Manager (tenant)
  const roleData: Array<{
    name: string;
    description: string;
    tenantId: string | null;
    isSystemRole: boolean;
    jwtExpiryDays: number;
  }> = [
    {
      name: ROLES.SUPER_ADMIN,
      description: "Platform Super Administrator",
      tenantId: null,
      isSystemRole: true,
      jwtExpiryDays: 30,
    },
    {
      name: ROLES.ADMIN,
      description: "Administrator with staff and attendance management",
      tenantId: dineTenantId,
      isSystemRole: true,
      jwtExpiryDays: 30,
    },
    {
      name: ROLES.MANAGER,
      description: "Manager with QR scan and today's attendance view",
      tenantId: dineTenantId,
      isSystemRole: true,
      jwtExpiryDays: 7,
    },
  ];

  for (const role of roleData) {
    const existing = role.tenantId
      ? await db
          .select()
          .from(roles)
          .where(and(eq(roles.name, role.name), eq(roles.tenantId, role.tenantId)))
      : await db
          .select()
          .from(roles)
          .where(and(eq(roles.name, role.name), isNull(roles.tenantId)));

    if (existing.length === 0) {
      await db.insert(roles).values(role);
      console.log(`Created role: ${role.name} (tenant=${role.tenantId ?? "null"})`);
    }
  }

  await seedDefaultPermissions();

  // 4. Super Admin user
  const allRoles = await db.select().from(roles);
  const superAdminRole = allRoles.find(
    (r) => r.name === ROLES.SUPER_ADMIN && r.tenantId == null
  );

  if (superAdminRole) {
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.email, "rootjen@gmail.com"));
    if (existing.length === 0) {
      const passwordHash = await bcrypt.hash("RJ@AT#3", 12);
      await db.insert(users).values({
        id: uuidv4(),
        tenantId: null,
        email: "rootjen@gmail.com",
        passwordHash,
        fullName: "Super Admin",
        roleId: superAdminRole.id,
        mustChangePassword: false,
        isActive: true,
      });
      console.log("Created Super Admin user (rootjen@gmail.com)");
    } else if (existing[0].tenantId != null) {
      await db
        .update(users)
        .set({ tenantId: null, roleId: superAdminRole.id })
        .where(eq(users.id, existing[0].id));
      console.log("Updated Super Admin user to platform scope");
    }
  }

  // 5. Sections / shifts for Dine tenant
  const sectionData = [
    { name: "Kitchen", description: "Kitchen department" },
    { name: "Service", description: "Front of house service" },
    { name: "Management", description: "Management team" },
  ];

  for (const section of sectionData) {
    const existing = await db
      .select()
      .from(sections)
      .where(and(eq(sections.tenantId, dineTenantId), eq(sections.name, section.name)));
    if (existing.length === 0) {
      await db.insert(sections).values({ ...section, tenantId: dineTenantId });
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
    const existing = await db
      .select()
      .from(shifts)
      .where(and(eq(shifts.tenantId, dineTenantId), eq(shifts.name, shift.name)));
    if (existing.length === 0) {
      await db.insert(shifts).values({ ...shift, tenantId: dineTenantId });
      console.log(`Created shift: ${shift.name}`);
    }
  }

  // 6. Platform defaults + tenant overrides (operational settings only —
  // branding lives on the tenant record, session expiry on roles)
  const settingsData = [
    { key: "minimum_checkout_gap_value", value: "1" },
    { key: "minimum_checkout_gap_unit", value: "hours" },
    { key: "timezone", value: "Asia/Colombo" },
    { key: "grace_minutes", value: "15" },
  ];

  for (const setting of settingsData) {
    const existingDefault = await db
      .select()
      .from(systemSettingsDefaults)
      .where(eq(systemSettingsDefaults.key, setting.key));
    if (existingDefault.length === 0) {
      await db
        .insert(systemSettingsDefaults)
        .values({ ...setting, updatedAt: new Date() });
      console.log(`Created platform default: ${setting.key}`);
    }

    const existingTenant = await db
      .select()
      .from(systemSettings)
      .where(
        and(eq(systemSettings.tenantId, dineTenantId), eq(systemSettings.key, setting.key))
      );
    if (existingTenant.length === 0) {
      await db.insert(systemSettings).values({
        ...setting,
        tenantId: dineTenantId,
        updatedAt: new Date(),
      });
      console.log(`Created tenant setting: ${setting.key}`);
    }
  }

  console.log("Seeding complete!");
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});

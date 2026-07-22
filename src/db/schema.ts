import {
  mysqlTable,
  varchar,
  text,
  timestamp,
  datetime,
  boolean,
  int,
  date,
  time,
  mysqlEnum,
  index,
  uniqueIndex,
} from "drizzle-orm/mysql-core";
import { relations, sql } from "drizzle-orm";

// Old MySQL/MariaDB (shared hosting): only ONE `timestamp` column per table
// may use CURRENT_TIMESTAMP. The first timestamp also gets implicit auto defaults.
// Use timestamp ONLY for created_at; use datetime for everything else.
const createdAt = () =>
  timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull();

const updatedAt = () =>
  datetime("updated_at", { mode: "date" })
    .$defaultFn(() => new Date())
    .$onUpdateFn(() => new Date());

const dateTime = (name: string) => datetime(name, { mode: "date" });

export const tenants = mysqlTable(
  "tenants",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    name: varchar("name", { length: 255 }).notNull(),
    brandName: varchar("brand_name", { length: 255 }).notNull(),
    slug: varchar("slug", { length: 100 }).notNull(),
    mobile: varchar("mobile", { length: 20 }),
    address: text("address"),
    themePrimary: varchar("theme_primary", { length: 7 }).notNull().default("#16a34a"),
    themeSecondary: varchar("theme_secondary", { length: 7 }).notNull().default("#14532d"),
    status: mysqlEnum("status", ["active", "suspended", "trial"]).default("active").notNull(),
    employeeNoPrefix: varchar("employee_no_prefix", { length: 20 }).notNull().default("DNME"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => ({
    slugIdx: uniqueIndex("tenants_slug_uidx").on(table.slug),
  })
);

export const tenantAssets = mysqlTable(
  "tenant_assets",
  {
    id: int("id").primaryKey().autoincrement(),
    tenantId: varchar("tenant_id", { length: 36 })
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    assetType: mysqlEnum("asset_type", ["logo", "splash", "favicon"]).notNull(),
    url: varchar("url", { length: 500 }).notNull(),
    updatedAt: datetime("updated_at", { mode: "date" })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdateFn(() => new Date()),
  },
  (table) => ({
    tenantAssetIdx: uniqueIndex("tenant_asset_uidx").on(table.tenantId, table.assetType),
    tenantIdIdx: index("tenant_assets_tenant_idx").on(table.tenantId),
  })
);

export const tenantFeatures = mysqlTable(
  "tenant_features",
  {
    id: int("id").primaryKey().autoincrement(),
    tenantId: varchar("tenant_id", { length: 36 })
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    featureKey: varchar("feature_key", { length: 100 }).notNull(),
    enabled: boolean("enabled").default(true).notNull(),
  },
  (table) => ({
    tenantFeatureIdx: uniqueIndex("tenant_feature_uidx").on(table.tenantId, table.featureKey),
    tenantIdIdx: index("tenant_features_tenant_idx").on(table.tenantId),
  })
);

export const permissions = mysqlTable(
  "permissions",
  {
    id: int("id").primaryKey().autoincrement(),
    key: varchar("key", { length: 100 }).notNull(),
    label: varchar("label", { length: 255 }).notNull(),
    category: varchar("category", { length: 100 }).notNull(),
  },
  (table) => ({
    keyIdx: uniqueIndex("permissions_key_uidx").on(table.key),
  })
);

export const roles = mysqlTable(
  "roles",
  {
    id: int("id").primaryKey().autoincrement(),
    tenantId: varchar("tenant_id", { length: 36 }).references(() => tenants.id, {
      onDelete: "cascade",
    }),
    name: varchar("name", { length: 50 }).notNull(),
    description: text("description"),
    isSystemRole: boolean("is_system_role").default(false).notNull(),
    /** Session (JWT + cookie) validity in days for users holding this role. */
    jwtExpiryDays: int("jwt_expiry_days").default(30).notNull(),
    createdBy: varchar("created_by", { length: 36 }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => ({
    tenantNameIdx: uniqueIndex("roles_tenant_name_uidx").on(table.tenantId, table.name),
    tenantIdIdx: index("roles_tenant_idx").on(table.tenantId),
  })
);

export const rolePermissions = mysqlTable(
  "role_permissions",
  {
    id: int("id").primaryKey().autoincrement(),
    roleId: int("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    permissionId: int("permission_id")
      .notNull()
      .references(() => permissions.id, { onDelete: "cascade" }),
    permissionKey: varchar("permission_key", { length: 100 }).notNull(),
    createdAt: createdAt(),
  },
  (table) => ({
    rolePermissionIdx: uniqueIndex("role_permission_uidx").on(table.roleId, table.permissionId),
    roleKeyIdx: index("role_permission_key_idx").on(table.roleId, table.permissionKey),
  })
);

export const users = mysqlTable(
  "users",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    tenantId: varchar("tenant_id", { length: 36 }).references(() => tenants.id, {
      onDelete: "restrict",
    }),
    email: varchar("email", { length: 255 }).notNull(),
    passwordHash: varchar("password_hash", { length: 255 }).notNull(),
    fullName: varchar("full_name", { length: 255 }).notNull(),
    roleId: int("role_id")
      .notNull()
      .references(() => roles.id),
    mustChangePassword: boolean("must_change_password").default(false).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => ({
    emailIdx: uniqueIndex("users_email_uidx").on(table.email),
    tenantIdIdx: index("users_tenant_idx").on(table.tenantId),
  })
);

export const passwordHistory = mysqlTable(
  "password_history",
  {
    id: int("id").primaryKey().autoincrement(),
    tenantId: varchar("tenant_id", { length: 36 }),
    userId: varchar("user_id", { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    passwordHash: varchar("password_hash", { length: 255 }).notNull(),
    createdAt: createdAt(),
  },
  (table) => ({
    tenantIdIdx: index("password_history_tenant_idx").on(table.tenantId),
  })
);

export const sections = mysqlTable(
  "sections",
  {
    id: int("id").primaryKey().autoincrement(),
    tenantId: varchar("tenant_id", { length: 36 })
      .notNull()
      .references(() => tenants.id, { onDelete: "restrict" }),
    name: varchar("name", { length: 100 }).notNull(),
    description: text("description"),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => ({
    tenantNameIdx: uniqueIndex("sections_tenant_name_uidx").on(table.tenantId, table.name),
    tenantIdIdx: index("sections_tenant_idx").on(table.tenantId),
  })
);

export const shifts = mysqlTable(
  "shifts",
  {
    id: int("id").primaryKey().autoincrement(),
    tenantId: varchar("tenant_id", { length: 36 })
      .notNull()
      .references(() => tenants.id, { onDelete: "restrict" }),
    name: varchar("name", { length: 100 }).notNull(),
    startTime: time("start_time").notNull(),
    endTime: time("end_time").notNull(),
    gracePeriodMinutes: int("grace_period_minutes").default(15).notNull(),
    lateThresholdMinutes: int("late_threshold_minutes").default(30).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => ({
    tenantNameIdx: uniqueIndex("shifts_tenant_name_uidx").on(table.tenantId, table.name),
    tenantIdIdx: index("shifts_tenant_idx").on(table.tenantId),
  })
);

export const staff = mysqlTable(
  "staff",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    tenantId: varchar("tenant_id", { length: 36 })
      .notNull()
      .references(() => tenants.id, { onDelete: "restrict" }),
    employeeNo: varchar("employee_no", { length: 50 }).notNull(),
    firstName: varchar("first_name", { length: 100 }).notNull(),
    lastName: varchar("last_name", { length: 100 }).notNull(),
    fullName: varchar("full_name", { length: 255 }).notNull(),
    mobile: varchar("mobile", { length: 20 }).notNull(),
    nic: varchar("nic", { length: 20 }).notNull(),
    gender: mysqlEnum("gender", ["male", "female", "other"]).notNull(),
    sectionId: int("section_id").references(() => sections.id),
    designation: varchar("designation", { length: 100 }),
    shiftStartTime: time("shift_start_time"),
    shiftEndTime: time("shift_end_time"),
    defaultShiftId: int("default_shift_id").references(() => shifts.id),
    status: mysqlEnum("status", ["active", "inactive"]).default("active").notNull(),
    qrCode: text("qr_code"),
    notes: text("notes"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => ({
    tenantEmployeeNoIdx: uniqueIndex("staff_tenant_employee_no_uidx").on(
      table.tenantId,
      table.employeeNo
    ),
    tenantMobileIdx: uniqueIndex("staff_tenant_mobile_uidx").on(table.tenantId, table.mobile),
    tenantNicIdx: uniqueIndex("staff_tenant_nic_uidx").on(table.tenantId, table.nic),
    tenantIdIdx: index("staff_tenant_idx").on(table.tenantId),
    employeeNoIdx: index("employee_no_idx").on(table.employeeNo),
    statusIdx: index("status_idx").on(table.status),
  })
);

export const attendance = mysqlTable(
  "attendance",
  {
    id: int("id").primaryKey().autoincrement(),
    tenantId: varchar("tenant_id", { length: 36 })
      .notNull()
      .references(() => tenants.id, { onDelete: "restrict" }),
    staffId: varchar("staff_id", { length: 36 })
      .notNull()
      .references(() => staff.id),
    date: date("date").notNull(),
    checkIn: dateTime("check_in"),
    checkOut: dateTime("check_out"),
    status: mysqlEnum("status", [
      "present",
      "absent",
      "late",
      "working",
      "checked_out",
      "leave",
    ])
      .default("absent")
      .notNull(),
    manual: boolean("manual").default(false).notNull(),
    createdBy: varchar("created_by", { length: 36 }).references(() => users.id),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => ({
    tenantStaffDateIdx: uniqueIndex("attendance_tenant_staff_date_uidx").on(
      table.tenantId,
      table.staffId,
      table.date
    ),
    tenantIdIdx: index("attendance_tenant_idx").on(table.tenantId),
    staffDateIdx: index("staff_date_idx").on(table.staffId, table.date),
  })
);

export const attendanceLogs = mysqlTable(
  "attendance_logs",
  {
    id: int("id").primaryKey().autoincrement(),
    tenantId: varchar("tenant_id", { length: 36 })
      .notNull()
      .references(() => tenants.id, { onDelete: "restrict" }),
    attendanceId: int("attendance_id")
      .notNull()
      .references(() => attendance.id),
    staffId: varchar("staff_id", { length: 36 })
      .notNull()
      .references(() => staff.id),
    action: mysqlEnum("action", ["check_in", "check_out", "manual_edit"]).notNull(),
    performedBy: varchar("performed_by", { length: 36 }).references(() => users.id),
    reason: text("reason"),
    metadata: text("metadata"),
    createdAt: createdAt(),
  },
  (table) => ({
    tenantIdIdx: index("attendance_logs_tenant_idx").on(table.tenantId),
  })
);

export const systemSettingsDefaults = mysqlTable("system_settings_defaults", {
  key: varchar("key", { length: 100 }).primaryKey(),
  value: text("value").notNull(),
  updatedAt: datetime("updated_at", { mode: "date" })
    .notNull()
    .$onUpdateFn(() => new Date()),
});

export const systemSettings = mysqlTable(
  "system_settings",
  {
    id: int("id").primaryKey().autoincrement(),
    tenantId: varchar("tenant_id", { length: 36 })
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    key: varchar("key", { length: 100 }).notNull(),
    value: text("value").notNull(),
    updatedAt: datetime("updated_at", { mode: "date" })
      .notNull()
      .$onUpdateFn(() => new Date()),
  },
  (table) => ({
    tenantKeyIdx: uniqueIndex("system_settings_tenant_key_uidx").on(table.tenantId, table.key),
    tenantIdIdx: index("system_settings_tenant_idx").on(table.tenantId),
  })
);

export const auditLogs = mysqlTable(
  "audit_logs",
  {
    id: int("id").primaryKey().autoincrement(),
    tenantId: varchar("tenant_id", { length: 36 }),
    userId: varchar("user_id", { length: 36 }).references(() => users.id),
    action: varchar("action", { length: 100 }).notNull(),
    entity: varchar("entity", { length: 100 }),
    entityId: varchar("entity_id", { length: 100 }),
    details: text("details"),
    beforeJson: text("before_json"),
    afterJson: text("after_json"),
    ipAddress: varchar("ip_address", { length: 45 }),
    createdAt: createdAt(),
  },
  (table) => ({
    tenantIdIdx: index("audit_logs_tenant_idx").on(table.tenantId),
  })
);

export const holidays = mysqlTable(
  "holidays",
  {
    id: int("id").primaryKey().autoincrement(),
    tenantId: varchar("tenant_id", { length: 36 })
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 255 }).notNull(),
    date: date("date").notNull(),
    description: text("description"),
    createdAt: createdAt(),
  },
  (table) => ({
    tenantIdIdx: index("holidays_tenant_idx").on(table.tenantId),
  })
);

export const tenantsRelations = relations(tenants, ({ many }) => ({
  users: many(users),
  roles: many(roles),
  staff: many(staff),
  assets: many(tenantAssets),
  features: many(tenantFeatures),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  role: one(roles, { fields: [users.roleId], references: [roles.id] }),
  tenant: one(tenants, { fields: [users.tenantId], references: [tenants.id] }),
  passwordHistory: many(passwordHistory),
}));

export const rolesRelations = relations(roles, ({ one, many }) => ({
  tenant: one(tenants, { fields: [roles.tenantId], references: [tenants.id] }),
  permissions: many(rolePermissions),
}));

export const rolePermissionsRelations = relations(rolePermissions, ({ one }) => ({
  role: one(roles, { fields: [rolePermissions.roleId], references: [roles.id] }),
  permission: one(permissions, {
    fields: [rolePermissions.permissionId],
    references: [permissions.id],
  }),
}));

export const staffRelations = relations(staff, ({ one, many }) => ({
  tenant: one(tenants, { fields: [staff.tenantId], references: [tenants.id] }),
  section: one(sections, { fields: [staff.sectionId], references: [sections.id] }),
  defaultShift: one(shifts, { fields: [staff.defaultShiftId], references: [shifts.id] }),
  attendance: many(attendance),
}));

export const attendanceRelations = relations(attendance, ({ one, many }) => ({
  tenant: one(tenants, { fields: [attendance.tenantId], references: [tenants.id] }),
  staff: one(staff, { fields: [attendance.staffId], references: [staff.id] }),
  createdByUser: one(users, { fields: [attendance.createdBy], references: [users.id] }),
  logs: many(attendanceLogs),
}));

export type Tenant = typeof tenants.$inferSelect;
export type User = typeof users.$inferSelect;
export type Role = typeof roles.$inferSelect;
export type Staff = typeof staff.$inferSelect;
export type Attendance = typeof attendance.$inferSelect;
export type Section = typeof sections.$inferSelect;
export type Shift = typeof shifts.$inferSelect;
export type SystemSetting = typeof systemSettings.$inferSelect;
export type AuditLog = typeof auditLogs.$inferSelect;
export type Permission = typeof permissions.$inferSelect;

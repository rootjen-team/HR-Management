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

export const roles = mysqlTable("roles", {
  id: int("id").primaryKey().autoincrement(),
  name: varchar("name", { length: 50 }).notNull().unique(),
  description: text("description"),
  createdAt: createdAt(),
});

export const rolePermissions = mysqlTable(
  "role_permissions",
  {
    id: int("id").primaryKey().autoincrement(),
    roleId: int("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    permissionKey: varchar("permission_key", { length: 100 }).notNull(),
    createdAt: createdAt(),
  },
  (table) => ({
    rolePermissionIdx: index("role_permission_idx").on(table.roleId, table.permissionKey),
  })
);

export const users = mysqlTable("users", {
  id: varchar("id", { length: 36 }).primaryKey(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  fullName: varchar("full_name", { length: 255 }).notNull(),
  roleId: int("role_id")
    .notNull()
    .references(() => roles.id),
  mustChangePassword: boolean("must_change_password").default(false).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const passwordHistory = mysqlTable("password_history", {
  id: int("id").primaryKey().autoincrement(),
  userId: varchar("user_id", { length: 36 })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  createdAt: createdAt(),
});

export const sections = mysqlTable("sections", {
  id: int("id").primaryKey().autoincrement(),
  name: varchar("name", { length: 100 }).notNull().unique(),
  description: text("description"),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const shifts = mysqlTable("shifts", {
  id: int("id").primaryKey().autoincrement(),
  name: varchar("name", { length: 100 }).notNull(),
  startTime: time("start_time").notNull(),
  endTime: time("end_time").notNull(),
  gracePeriodMinutes: int("grace_period_minutes").default(15).notNull(),
  lateThresholdMinutes: int("late_threshold_minutes").default(30).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const staff = mysqlTable(
  "staff",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    employeeNo: varchar("employee_no", { length: 50 }).notNull().unique(),
    firstName: varchar("first_name", { length: 100 }).notNull(),
    lastName: varchar("last_name", { length: 100 }).notNull(),
    fullName: varchar("full_name", { length: 255 }).notNull(),
    mobile: varchar("mobile", { length: 20 }).notNull().unique(),
    nic: varchar("nic", { length: 20 }).notNull().unique(),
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
    employeeNoIdx: index("employee_no_idx").on(table.employeeNo),
    statusIdx: index("status_idx").on(table.status),
  })
);

export const attendance = mysqlTable(
  "attendance",
  {
    id: int("id").primaryKey().autoincrement(),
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
    staffDateIdx: index("staff_date_idx").on(table.staffId, table.date),
  })
);

export const attendanceLogs = mysqlTable("attendance_logs", {
  id: int("id").primaryKey().autoincrement(),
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
});

export const systemSettings = mysqlTable("system_settings", {
  id: int("id").primaryKey().autoincrement(),
  key: varchar("key", { length: 100 }).notNull().unique(),
  value: text("value").notNull(),
  updatedAt: datetime("updated_at", { mode: "date" })
    .notNull()
    .$onUpdateFn(() => new Date()),
});

export const auditLogs = mysqlTable("audit_logs", {
  id: int("id").primaryKey().autoincrement(),
  userId: varchar("user_id", { length: 36 }).references(() => users.id),
  action: varchar("action", { length: 100 }).notNull(),
  entity: varchar("entity", { length: 100 }),
  entityId: varchar("entity_id", { length: 100 }),
  details: text("details"),
  ipAddress: varchar("ip_address", { length: 45 }),
  createdAt: createdAt(),
});

export const holidays = mysqlTable("holidays", {
  id: int("id").primaryKey().autoincrement(),
  name: varchar("name", { length: 255 }).notNull(),
  date: date("date").notNull(),
  description: text("description"),
  createdAt: createdAt(),
});

export const usersRelations = relations(users, ({ one, many }) => ({
  role: one(roles, { fields: [users.roleId], references: [roles.id] }),
  passwordHistory: many(passwordHistory),
}));

export const rolesRelations = relations(roles, ({ many }) => ({
  permissions: many(rolePermissions),
}));

export const rolePermissionsRelations = relations(rolePermissions, ({ one }) => ({
  role: one(roles, { fields: [rolePermissions.roleId], references: [roles.id] }),
}));

export const staffRelations = relations(staff, ({ one, many }) => ({
  section: one(sections, { fields: [staff.sectionId], references: [sections.id] }),
  defaultShift: one(shifts, { fields: [staff.defaultShiftId], references: [shifts.id] }),
  attendance: many(attendance),
}));

export const attendanceRelations = relations(attendance, ({ one, many }) => ({
  staff: one(staff, { fields: [attendance.staffId], references: [staff.id] }),
  createdByUser: one(users, { fields: [attendance.createdBy], references: [users.id] }),
  logs: many(attendanceLogs),
}));

export type User = typeof users.$inferSelect;
export type Role = typeof roles.$inferSelect;
export type Staff = typeof staff.$inferSelect;
export type Attendance = typeof attendance.$inferSelect;
export type Section = typeof sections.$inferSelect;
export type Shift = typeof shifts.$inferSelect;
export type SystemSetting = typeof systemSettings.$inferSelect;
export type AuditLog = typeof auditLogs.$inferSelect;

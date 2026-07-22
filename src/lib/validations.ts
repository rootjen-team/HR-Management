import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Must contain uppercase letter")
    .regex(/[a-z]/, "Must contain lowercase letter")
    .regex(/[0-9]/, "Must contain number"),
  confirmPassword: z.string(),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

export const staffSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  mobile: z.string().min(1, "Mobile number is required"),
  nic: z.string().min(1, "NIC is required"),
  gender: z.enum(["male", "female"], { required_error: "Gender is required" }),
  sectionId: z.coerce.number().optional().nullable(),
  shiftStartTime: z.string().min(1, "Start time is required"),
  shiftEndTime: z.string().min(1, "End time is required"),
  status: z.enum(["active", "inactive"]).default("active"),
  notes: z.string().optional(),
});

export const staffUpdateSchema = staffSchema.extend({
  employeeNo: z.string().optional(),
});

export const manualAttendanceSchema = z.object({
  staffId: z.string().uuid("Invalid staff ID"),
  date: z.string().min(1, "Date is required"),
  time: z.string().min(1, "Time is required"),
  type: z.enum(["check_in", "check_out"]),
  reason: z.string().min(1, "Reason is required"),
});

export const scanAttendanceSchema = z.object({
  staffId: z.string().trim().min(1, "Staff UUID or employee number is required"),
  type: z.enum(["check_in", "check_out"]),
});

export const staffLookupSchema = z.object({
  staffId: z.string().trim().min(1, "Staff UUID or employee number is required"),
});

const userCredentialsSchema = z.object({
  email: z.string().email("Invalid email"),
  fullName: z.string().trim().min(1, "Full name is required"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const createUserSchema = userCredentialsSchema.extend({
  role: z.enum(["admin", "manager"]),
});

export const createTenantUserSchema = userCredentialsSchema
  .extend({
    role: z.enum(["admin", "manager"]).optional(),
    roleId: z.coerce.number().int().positive("A valid role is required").optional(),
  })
  .refine((data) => data.roleId !== undefined || data.role !== undefined, {
    message: "Role is required",
    path: ["roleId"],
  });

export const settingsSchema = z.object({
  minimum_checkout_gap_value: z.coerce.number().min(0),
  minimum_checkout_gap_unit: z.enum(["minutes", "hours"]),
  timezone: z.string().min(1),
  grace_minutes: z.coerce.number().min(0),
});

export const markLeaveSchema = z
  .object({
    attendanceId: z.coerce.number().optional(),
    staffId: z.string().uuid().optional(),
    date: z.string().min(1).optional(),
    reason: z.string().min(1, "Reason is required"),
  })
  .refine((data) => data.attendanceId != null || (data.staffId && data.date), {
    message: "Staff and date are required for absent records",
  });

export const sectionSchema = z.object({
  name: z.string().min(1, "Section name is required"),
  description: z.string().optional(),
  isActive: z.boolean().default(true),
});

export const shiftSchema = z.object({
  name: z.string().min(1, "Shift name is required"),
  startTime: z.string().min(1, "Start time is required"),
  endTime: z.string().min(1, "End time is required"),
  gracePeriodMinutes: z.coerce.number().min(0).default(15),
  lateThresholdMinutes: z.coerce.number().min(0).default(30),
  isActive: z.boolean().default(true),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type StaffInput = z.infer<typeof staffSchema>;
export type ManualAttendanceInput = z.infer<typeof manualAttendanceSchema>;
export type ScanAttendanceInput = z.infer<typeof scanAttendanceSchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;
export type SettingsInput = z.infer<typeof settingsSchema>;

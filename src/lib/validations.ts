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
  employeeNo: z.string().min(1, "Employee number is required"),
  fullName: z.string().min(1, "Full name is required"),
  mobile: z.string().optional(),
  nic: z.string().optional(),
  gender: z.enum(["male", "female", "other"]).optional(),
  sectionId: z.coerce.number().optional().nullable(),
  designation: z.string().optional(),
  defaultShiftId: z.coerce.number().optional().nullable(),
  status: z.enum(["active", "inactive"]).default("active"),
  notes: z.string().optional(),
});

export const manualAttendanceSchema = z.object({
  staffId: z.string().uuid("Invalid staff ID"),
  date: z.string().min(1, "Date is required"),
  time: z.string().min(1, "Time is required"),
  type: z.enum(["check_in", "check_out"]),
  reason: z.string().min(1, "Reason is required"),
});

export const scanAttendanceSchema = z.object({
  staffId: z.string().uuid("Invalid staff ID"),
  type: z.enum(["check_in", "check_out"]),
});

export const createUserSchema = z.object({
  email: z.string().email("Invalid email"),
  fullName: z.string().min(1, "Full name is required"),
  role: z.enum(["admin", "manager"]),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const settingsSchema = z.object({
  minimum_checkout_gap_hours: z.coerce.number().min(0),
  company_name: z.string().min(1),
  timezone: z.string().min(1),
  grace_minutes: z.coerce.number().min(0),
  qr_expiry_hours: z.coerce.number().min(0),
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

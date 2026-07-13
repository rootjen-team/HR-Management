# Product Requirements Document (PRD)

# Dine n Me – QR Attendance Tracker

## 1. Overview
A web-based attendance management system for **Dine n Me** built with:
- Next.js (App Router)
- TypeScript
- Tailwind CSS
- Drizzle ORM
- MySQL (or PostgreSQL)
- QR-based attendance

## 2. Goals
- QR check-in/check-out
- Secure role-based access
- Manual attendance corrections
- Staff scheduling
- Attendance reports
- Password management
- Audit logs

## 3. Roles

### Super Admin
Seeded only.
Permissions:
- Create Admin
- Create Manager
- System settings
- Attendance gap settings (default 1 hour)
- View all reports
- Reset any user password
- Manage sections
- Audit logs

### Admin
Created by Super Admin.
First login requires password change.
Permissions:
- CRUD Staff
- Generate & Download Staff QR
- Manual Check-in/out
- Attendance reports
- Export CSV/PDF
- Cannot create Admin/Super Admin

### Manager
Created by Super Admin.
Permissions:
- QR Scan
- Check-in
- Check-out
- View today's attendance only

## 4. Authentication
- Secure password hashing
- Previous password verification for self-reset
- First login password change
- JWT Authentication
- Role middleware

## 5. Staff Fields
- Staff ID (UUID)
- Employee No
- Full Name
- Mobile
- NIC
- Gender
- Section
- Designation
- Default Shift
- Status
- QR Code
- Created/Updated dates

## 6. Shift
- Name
- Start Time
- End Time
- Grace Period
- Late Threshold
- Active

Examples:
- 10:30 AM – 11:00 PM
- 03:00 PM – 11:00 PM

## 7. QR Attendance
Flow:
1. Manager selects Check-in or Check-out.
2. Scan QR.
3. System validates staff.
4. Today's attendance auto-selected.
5. Prevent duplicate actions.
6. Prevent checkout before minimum gap.
7. Save attendance.
8. Show success/error.

QR payload:
- UUID only.

## 8. Attendance Rules
- Auto date = today
- Check-in only once until checked out
- Check-out only after minimum hours
- Configurable minimum gap (default 1h)
- Manual override by Admin

## 9. Manual Attendance
Admin only.
Fields:
- Staff
- Date
- Time
- Type
- Reason

Audit every manual edit.

## 10. Reports
Dashboard:
- Present
- Absent
- Late
- Working
- Checked Out

Reports:
- Daily
- Weekly
- Monthly
- Employee
- Late arrivals
- Missing checkout
- Overtime

Export:
- CSV
- PDF

## 11. Dashboard
Cards:
- Total Staff
- Present
- Absent
- Checked In
- Checked Out

Charts:
- Daily attendance
- Weekly trend

## 12. Notifications
- First login password change
- Invalid QR
- Early checkout
- Duplicate scan

## 13. Additional Features
- Search & filters
- Active/Inactive staff
- Section management
- Holiday calendar
- Leave management (future)
- Notes
- Audit logs
- Responsive UI
- Dark mode

## 14. Database Tables
users
roles
staff
sections
shifts
attendance
attendance_logs
system_settings
password_history
audit_logs

## 15. Attendance Table
- id
- staff_id
- date
- check_in
- check_out
- status
- manual
- created_by

## 16. System Settings
- Minimum checkout gap
- QR expiry (optional)
- Company name
- Timezone
- Grace minutes

## 17. Pages
/login
/dashboard
/users
/staff
/staff/new
/staff/edit
/staff/[id]
/attendance
/attendance/manual
/attendance/reports
/settings
/profile

## 18. API
POST /api/auth/login
POST /api/auth/change-password
GET /api/staff
POST /api/staff
PUT /api/staff/:id
DELETE /api/staff/:id
GET /api/staff/:id/qr
POST /api/attendance/scan
POST /api/attendance/manual
GET /api/reports/daily
GET /api/reports/monthly
GET /api/settings
PUT /api/settings

## 19. Tech
Next.js App Router
Tailwind CSS
Drizzle ORM
MySQL
Zod
React Hook Form
shadcn/ui
JWT

## 20. AI Build Prompt
Build a production-ready QR attendance system exactly according to this PRD using Next.js App Router, Tailwind CSS, Drizzle ORM and MySQL. Use a clean scalable architecture, RBAC, server actions/API routes, UUID-based QR generation, audit logs, secure authentication, responsive UI, exports, reports, validations, and reusable components.

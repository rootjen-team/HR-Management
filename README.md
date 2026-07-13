# Dine n Me - QR Attendance Tracker

A production-ready QR-based attendance management system built with Next.js, TypeScript, Tailwind CSS, Drizzle ORM, and MySQL.

## Features

- **QR Check-in/Check-out** - Scan staff QR codes for attendance
- **Role-Based Access Control** - Super Admin, Admin, and Manager roles
- **Staff Management** - CRUD operations with QR code generation
- **Manual Attendance** - Admin override with audit logging
- **Reports & Exports** - Daily, monthly, late arrivals, missing checkout reports with CSV export
- **Dashboard** - Real-time attendance overview with charts
- **Audit Logs** - Complete activity tracking
- **Dark Mode** - System-aware theme support
- **Responsive UI** - Mobile-friendly design

## Tech Stack

- Next.js 15 (App Router)
- TypeScript
- Tailwind CSS + shadcn/ui components
- Drizzle ORM
- MySQL 8
- JWT Authentication
- Zod validation
- React Hook Form
- Recharts
- html5-qrcode

## Getting Started

### Prerequisites

- Node.js 18+
- MySQL 8 instance

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

Copy `.env.example` to `.env` and set your MySQL connection details:

```bash
cp .env.example .env
```

```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=dine_n_me
```

### 3. Create database tables

Use **one** of these (not both):

```bash
# Option A: apply migration SQL files (recommended for production)
npm run db:migrate

# Option B: push schema directly (good for local dev)
npm run db:push
```

**Note:** Shared/hosted MySQL (e.g. `sql12832903`) often uses older MySQL/MariaDB with strict timestamp limits. This schema uses only one auto-timestamp column per table for compatibility.

If `db:migrate` failed before, drop any partial tables in phpMyAdmin and delete the `__drizzle_migrations` table if it exists, then:

```bash
rm -rf drizzle
npm run db:generate
npm run db:migrate
npm run db:seed
```

### 4. Seed initial data

```bash
npm run db:seed
```

This creates:
- Roles (super_admin, admin, manager)
- Super Admin user: `hello.rootjen@gmail.com` / `RJ@Dine-n-me#3`
- Default sections (Kitchen, Service, Bar, Management)
- Default shifts (Morning, Evening)
- System settings

### 5. Run development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Default Login

| Role | Email | Password |
|------|-------|----------|
| Super Admin | hello.rootjen@gmail.com | RJ@Dine-n-me#3 |

## Roles & Permissions

| Feature | Super Admin | Admin | Manager |
|---------|:-----------:|:-----:|:-------:|
| Dashboard | Yes | Yes | Yes |
| User Management | Yes | No | No |
| Staff CRUD | Yes | Yes | No |
| QR Scan | Yes | Yes | Yes |
| Manual Attendance | Yes | Yes | No |
| Reports & Export | Yes | Yes | No |
| Settings | Yes | No | No |
| Audit Logs | Yes | No | No |

## Pages

- `/login` - Authentication
- `/dashboard` - Attendance overview
- `/users` - User management (Super Admin)
- `/staff` - Staff list
- `/staff/new` - Add staff
- `/staff/[id]` - Staff detail & QR
- `/staff/[id]/edit` - Edit staff
- `/attendance` - QR scanner
- `/attendance/manual` - Manual entry
- `/attendance/reports` - Reports & exports
- `/settings` - System settings
- `/profile` - Change password
- `/audit` - Audit logs

## API Endpoints

- `POST /api/auth/login`
- `POST /api/auth/change-password`
- `GET/POST /api/staff`
- `GET/PUT/DELETE /api/staff/:id`
- `GET /api/staff/:id/qr`
- `POST /api/attendance/scan`
- `POST /api/attendance/manual`
- `GET /api/reports/daily`
- `GET /api/reports/monthly`
- `GET/PUT /api/settings`

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start dev server |
| `npm run build` | Production build |
| `npm run db:push` | Push schema to database |
| `npm run db:seed` | Seed initial data |
| `npm run db:clear` | Delete all data (keeps tables) |
| `npm run db:reset` | Drop all tables and schema |
| `npm run db:studio` | Open Drizzle Studio |

## License

Private - Dine n Me

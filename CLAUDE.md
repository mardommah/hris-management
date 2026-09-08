# NeoHRIS - Project Notes

## Critical Rules

- **Local dev uses remote Cloudflare D1** — `wrangler dev` connects to the real remote database, not a local simulation.
- **NEVER run `db:migrate` or `db:seed` (or any migration/seed command) without explicit user approval.** These commands modify the live remote database and cannot be undone easily.
- Commands requiring approval before execution:
  - `bun run db:migrate` / `wrangler d1 migrations apply`
  - `bun run db:seed` / `npx wrangler d1 execute ... --remote`
  - Any `wrangler d1 execute` with `--remote` flag
  - Any destructive SQL (DROP, DELETE without WHERE, TRUNCATE)

---

## Tech Stack
- **Runtime:** Bun v1.1.21+
- **Backend:** Hono (Cloudflare Workers)
- **Frontend:** SvelteKit (Svelte 5, runes mode)
- **Database:** Cloudflare D1 (SQLite) via Drizzle ORM
- **Storage:** Cloudflare R2
- **Auth:** JWT (cookie-based) + bcryptjs

## Conventions
- Server modules follow pattern: `src/server/modules/{name}/{name}.controller.ts`
- Frontend services: `src/client/src/lib/services/{name}.service.ts`
- Shared types: `src/shared/types/index.ts`
- Database schemas: `src/server/db/schema/{name}.schema.ts`
- UI components: `src/client/src/lib/components/ui/`

## Recent Changes
- **2026-09-08:** Fixed employee edit bug — backend PUT `/employees/:id` now accepts all editable fields (address, gender, employmentStatus, joinDate, branchId, leaveQuota) instead of only 5 fields. Address stored in `email` column. Frontend `openEdit` now reads address from `emp.email`. Updated `UpdateEmployeeData` interface. Non-superadmin restricted to updating fullName/phone/position only.
- **2026-09-08:** Fixed leave creation ISE (migration) — created migration `0003_fix_leave_indexes.sql` to drop overly restrictive UNIQUE indexes on `leave_requests` (employee_id, branch_id, status, dates, submitted_at, employee_id+status, branch_id+status, start_date+status) and `leave_history` (leave_request_id, created_at), recreating them as regular indexes. Schema code was updated previously but migration was never applied.
- **2026-09-08:** Added superadmin guard on employee CSV import (`POST /employees/import`) — now rejects non-superadmin users. Added superadmin self-demotion protection — cannot change own role, cannot demote last superadmin.
- **2026-09-07:** Removed all client-side console.log/console.error. Server-side console.error kept in catch blocks for error tracking.
- **2026-09-07:** Security audit & fixes: (1) Dashboard superadmin route now checks role (was missing). (2) Cookie `secure` flag now conditional on `ENVIRONMENT=production`. (3) Added input length validation (employees: 50/200/500/20/100, branches: 200/50/500/20, leaves: 1000, admin email: 254). (4) CSV import file size limit 5MB. (5) Admin email format validation added.
- **2026-09-07:** N+1 query fixes: (1) Admin dashboard employee leave stats now batch-queried with GROUP BY instead of per-employee. (2) Employee CSV import pre-fetches branches and existing codes into Maps. (3) Branch CSV import pre-fetches existing codes into Set.
- **2026-09-07:** Fixed employee add access control — only superadmin can add/import employees (button hidden for admin). Backend POST /employees now rejects non-superadmin. Changed form fields: "email" → "alamat", "kode karyawan" → "NIK karyawan", employmentStatus options changed to pkwtt/pkwt/trainee/parttime. Removed email column from table display.
- **2026-09-07:** Fixed leave creation ISE — removed overly restrictive unique indexes on `employeeId`, `branchId`, `status` in leave_requests table (changed to regular indexes). Also fixed leave_history unique indexes. Added searchable employee dropdown in leave submission modal. **NOTE: Previous fix was incomplete — schema code was updated but migration was never generated/applied. Created proper migration in 0003_fix_leave_indexes.sql on 2026-09-08.
- **2026-09-07:** Created reusable `FilterModal.svelte` component at `src/client/src/lib/components/ui/FilterModal.svelte`. Supports text, select, and date filter types with Cari/Reset buttons in modal. Updated employees, admins, and leaves pages to use FilterModal instead of inline filter dropdowns. Filter state tracked with `activeFilters` object. Filter count badge shown on button when filters active.
- **2026-09-06:** Added dashboard backend routes (`/dashboard/superadmin`, `/dashboard/admin`) with JWT protection. Created `src/server/modules/dashboard/dashboard.controller.ts`.
- **2026-09-06:** Added branches module (`/branches` CRUD + employee count) at `src/server/modules/branches/branches.controller.ts`.
- **2026-09-06:** Added employees module (`/employees` CRUD + CSV import) at `src/server/modules/employees/employees.controller.ts`.
- **2026-09-06:** Added leave module (`/leaves` CRUD + approve/reject/cancel) at `src/server/modules/leave/leave.controller.ts`.
- **2026-09-06:** Refactored `src/server/index.ts` to use `protectedRoutes` Hono sub-app for all JWT-protected routes.
- **2026-09-07:** Added sidebar collapse functionality for desktop. Sidebar can now be toggled between expanded (w-64) and collapsed (w-16) states. State persisted in localStorage. Updated `src/client/src/routes/+layout.svelte` and `src/client/src/lib/stores/ui.store.ts`.
- **2026-09-07:** Created reusable `Pagination.svelte` component at `src/client/src/lib/components/ui/Pagination.svelte` with page number buttons and ellipsis. Applied to branches, employees, and leaves pages. Fixed `getFilters()` bug in all stores (extra `()` call on `subscribe`).
- **2026-09-07:** Fixed mobile sidebar overlay issue. Added backdrop (`bg-black/50`) when sidebar is open on mobile, click-outside-to-close, Escape key to close, auto-close on navigation. Changed `sidebarOpen` default from `true` to `false` so sidebar starts hidden on mobile. Updated `+layout.svelte` and `ui.store.ts`.
- **2026-09-07:** Added batch CSV import feature for branches and employees. Created reusable `CsvImportModal.svelte` component with drag-drop, template download, and result display. Backend: added `POST /branches/import` route. Frontend: added `importCsv()` to branch/employee services and stores. Added import buttons to branches and employees pages.
- **2026-09-07:** Added database dump script at `scripts/dump-database.sh`. Uses `wrangler d1 execute` to export all tables to JSON. Run with `make db-dump` or `./scripts/dump-database.sh --remote`.
- **2026-09-07:** Added admin management feature (superadmin only). Backend: CRUD routes at `src/server/modules/admins/admins.controller.ts` with superadmin-only middleware. Frontend: `admin.service.ts`, `admin.store.ts`, `/admins` page with create/edit/delete. Sidebar menu shows "Admin" only for superadmin users.
- **2026-09-07:** Fixed admin page bugs: (1) Query missing role filter — added `role IN ('admin', 'superadmin')` condition. (2) Multi-condition filter broken — only first condition was used; switched to `and()` from drizzle-orm. (3) `StatusBadge` prop mismatch — was passing `active` (boolean) instead of `status` (string).
- **2026-09-07:** Added toast notification system for all CRUD operations. Created `toast.store.ts` and `Toast.svelte` component. Applied success/error toasts to admin, branch, employee, and leave modules.

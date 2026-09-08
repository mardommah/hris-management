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

## Superadmin Management

### Cara Ganti/Tambah Akun Superadmin

1. **Halaman Admin Management** (Recommended)
   - Login sebagai superadmin → buka `/admins` → **+ Tambah**
   - Buat akun baru dengan role `superadmin`

2. **Edit Role Akun yang Sudah Ada**
   - Login sebagai superadmin → buka `/admins` → klik **Edit**
   - Ubah role ke `superadmin`

3. **Reset Password via Database** (Jika lupa password)
   ```bash
   npx wrangler d1 execute neohris-db --remote --command "UPDATE users SET password_hash = '\$2a\$10\$...' WHERE email = 'email@contoh.com'"
   ```

4. **Seed Database** (Reset total, butuh approval)
   ```bash
   make db-seed
   ```

### Proteksi Superadmin
- Tidak bisa menghapus/hapus role superadmin terakhir (minimum 1 superadmin harus ada)
- Tidak bisa ubah role sendiri (anti self-demotion)
- JWT token menyimpan role → setelah edit role, user perlu login ulang untuk dapat akses baru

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

---

## Security Notes

### CORS Configuration
- Origins diatur via env `CORS_ORIGINS` (comma-separated)
- Default: `https://neohris.pages.dev, http://localhost:5173, http://localhost:3000`
- Production: set di `wrangler.toml` → `[vars] CORS_ORIGINS = "..."`
- Custom middleware: `src/server/middleware/cors.ts`

### Rate Limiting
- Apply ke semua route `/api/*` (bukan cuma auth)
- In-memory store — works within Worker isolate lifetime
- Config: `src/shared/constants/index.ts` → `RATE_LIMIT`
- Response header: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`

### Leave Approval Bug Fix
- `leaveUsed` update harus pakai `sql` template literal, bukan operator `+` langsung
- `employees.leaveUsed + leave.totalDays` → `sql\`${employees.leaveUsed} + ${leave.totalDays}\`
- Alasan: operator `+` di Drizzle column reference akan call `.toString()` → `[object Object]`

---

## Role-Based Access Control (RBAC)

### Role Definitions
- `superadmin` — Full access, can manage everything (employees, admins, branches, leave approval)
- `admin` — Limited access, scoped to their branch

### Permission Matrix

| Action | Superadmin | Admin |
|--------|-----------|-------|
| View employees | ✅ All branches | ✅ Own branch only |
| Create employee | ✅ | ❌ |
| Edit employee | ✅ | ❌ |
| Delete employee | ✅ | ❌ |
| Import CSV | ✅ | ❌ |
| Submit leave request | ✅ Any employee | ✅ Own branch employees |
| Approve/Reject leave | ✅ | ❌ (frontend-gated) |
| Manage admins | ✅ | ❌ |
| Manage branches | ✅ | ❌ |
| View dashboard | ✅ Full stats | ✅ Branch stats |

### Implementation Details
- **Backend guards:** `superadminGuard` in `src/server/app.ts` applies to `/api/admins` and `/api/branches`
- **Employee CRUD:** POST/PUT/DELETE endpoints check `payload.role !== 'superadmin'` directly in controller
- **Frontend buttons:** Edit/Delete wrapped in `{#if $isSuperAdmin}` in employees page
- **Leave approval:** Approve/Reject buttons gated by `$isSuperAdmin` in leaves page
- **Dashboard:** Separate endpoints (`/superadmin` vs `/admin`), frontend branches by role

### Key Files
- Backend route guards: `src/server/app.ts` (lines 69-85)
- Employee controller permissions: `src/server/modules/employees/employees.controller.ts`
- Frontend auth store: `src/client/src/lib/stores/auth.store.ts`
- Frontend role checks: `src/client/src/routes/+layout.svelte` (sidebar), individual pages

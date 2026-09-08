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

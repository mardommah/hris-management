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
- Default: `https://skage-hris.pages.dev, http://localhost:5173, http://localhost:3000`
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

### Dashboard Total Cabang Bug Fix
- Card "Total Cabang" di dashboard superadmin baca `dashData.employeesByBranch.length` (frontend), sedangkan query-nya `FROM employees INNER JOIN branches` → cabang yang belum punya karyawan gak pernah muncul → total cabang kurang
- Fix di `dashboard.controller.ts`: query dibalik jadi `FROM branches LEFT JOIN employees`, `total: count(employees.id)` (BUKAN `count()` — `COUNT(*)` ngitung 1 untuk cabang kosong karena row LEFT JOIN tetap ada), plus `orderBy(branches.name)`
- Efek samping bagus: tabel "Karyawan per Cabang" sekarang nampilin cabang kosong dengan angka 0

### Dashboard Stats Destructuring Bug Fix
- `Promise.all` dari beberapa `db.select()` return array of rows, bukan single row — harus destructure dulu (`const [row] = result`) sebelum akses field
- Bug lama di `dashboard.controller.ts` (`GET /dashboard/superadmin`): response JSON baca `.male`/`.female`/`.permanent`/dst langsung dari variabel array (`totalResult`) padahal row-nya udah didestructure ke `totalEmployeesRow` — array gak punya property itu jadi selalu `undefined` → fallback `|| 0` bikin chart "Distribusi Gender" & "Status Karyawan" selalu nol walau data DB benar. Sama juga kejadian di `dailyLeave` (pakai `todayLeave`/`pendingResult` array, bukan `todayLeaveRow`/`pendingRow`)
- Pelajaran: selalu pakai variabel row yang sudah didestructure, jangan variabel array hasil `Promise.all`, saat build response object

### SearchableSelect (Dropdown Bisa Dicari)
- Komponen baru: `src/client/src/lib/components/ui/SearchableSelect.svelte` — combobox generic, pola diambil dari pencarian karyawan di halaman Cuti
- API: `bind:value`, `options: { value, label, description? }[]`, `placeholder`, `required`, `disabled`, `emptyText`, `onChange`
- Fitur: filter by label + description, keyboard (ArrowUp/Down/Enter/Escape), highlight opsi terpilih, dropdown nutup lewat `onfocusout` + delay 120ms biar klik opsi kebaca duluan
- Input tampil label opsi terpilih saat tertutup, jadi query pas dibuka (`display` derived dari `open`)
- Required: pakai `required={required && !value}` di input yang kelihatan — JANGAN pakai hidden input `required`, browser bakal error "invalid form control is not focusable" dan submit gagal diam-diam
- Dipakai di form Ajukan Cuti (pilih karyawan, label `nama - cabang`, NIK + posisi jadi description) dan form Tambah/Edit Karyawan untuk Gender, Status Karyawan, dan Cabang (cabang nampilin kode sebagai description, bisa dicari by nama atau kode)
- **Dropdown di-portal ke `document.body` + `position: fixed`** — kalau pakai `absolute` di dalam modal, list ketutup sama `max-h-[90vh] overflow-y-auto` di `Modal.svelte`
- Posisi dihitung dari `getBoundingClientRect()` input, auto flip ke atas kalau ruang bawah kurang, dan di-update lewat listener `scroll` (capture phase, biar scroll modal ikut) + `resize`
- `z-[60]` supaya di atas modal (`z-50`); tutup lewat `window onmousedown` (cek target bukan input/menu), bukan `focusout`
- Escape saat dropdown kebuka di-`stopPropagation()` — kalau enggak, modal ikut ketutup
- Combobox manual lama di `leaves/+page.svelte` (`employeeSearch`/`showEmployeeDropdown`/`filteredEmployees`) udah dibuang, diganti komponen ini
- Catatan: dropdown karyawan di halaman Cuti masih ambil `employeeStore.load({ limit: 100 })` — kalau karyawan lebih dari 100, perlu server-side search

### CSV Import Template + Petunjuk Pengisian
- `CsvImportModal.svelte` punya prop `columnHelp: { column, description, example }[]`
- Efeknya dua: tabel "Petunjuk pengisian" di modal, dan file template hasil download berisi blok komentar `#` (petunjuk per kolom) + header + 1 baris contoh yang dikomentari
- Importer backend (`employees` & `branches`) skip baris yang diawali `#` → template bisa langsung diimport tanpa dibersihkan
- Konsekuensi: nomor baris di pesan error dihitung setelah baris `#` dibuang, jadi bisa beda dari nomor baris di file asli
- Nilai enum yang valid: `gender` = `male|female`, `employment_status` = `pkwtt|pkwt|trainee|parttime`, `join_date` = `YYYY-MM-DD`, `branch_code` = `branches.code`
- Importer karyawan sekarang validasi + normalisasi (`employees.controller.ts`, konstanta `GENDER_ALIASES` & `EMPLOYMENT_STATUS_ALIASES` di atas route import):
  - `gender`: `pria|laki-laki|laki|l|m|male` → `male`, `wanita|perempuan|p|f|female` → `female`. Gak dikenali = baris ditolak dengan pesan jelas
  - `employment_status`: `pkwtt|tetap|permanent`, `pkwt|kontrak|contract`, `trainee|training|magang|internship`, `parttime|part time|part-time|paruh waktu`
  - `join_date`: ditolak kalau `new Date()` NaN
  - `leave_quota`: kolom **opsional**, angka bulat >= 0, kosong = default 12
- Cast lama `as 'permanent' | 'contract' | 'internship'` udah dibuang (enum sebenarnya `pkwtt|pkwt|trainee|parttime`)

### Hapus Riwayat Cuti (Superadmin)
- Endpoint: `DELETE /api/leaves/:id` — guard `payload.role !== 'superadmin'` di controller (`leave.controller.ts`), bukan di `app.ts`
- Hapus permanen: `db.batch([...])` urutan restore kuota (kalau perlu) → `leave_history` → `leave_requests`
- Kalau status `approved`, `employees.leaveUsed` dikembalikan: `sql\`MAX(${employees.leaveUsed} - ${leave.totalDays}, 0)\`` (SQLite `MAX(a,b)` = scalar max, clamp biar gak negatif)
- Frontend: `leaveService.delete()` → `leaveStore.remove()` → tombol "Hapus" di tabel + "Hapus Riwayat" di detail modal, keduanya di-gate `{#if $isSuperAdmin}`
- Modal konfirmasi kasih peringatan kalau cuti approved (kuota bakal balik)

### Dashboard Tabel Cabang: Scroll + Pagination
- Tabel "Karyawan per Cabang" (`dashboard/+page.svelte`): container `overflow-y-auto max-h-80` + `thead` `sticky top-0 z-10`, plus pagination client-side 5 baris/halaman (`BRANCH_PAGE_SIZE`)
- Pagination pakai `branchPage` state + `branchCurrentPage` derived yang di-clamp ke `branchTotalPages` — jaga-jaga data mengecil setelah reload, page gak nyangkut di luar range
- Kontrol pagination cuma dirender kalau `branchRows.length > BRANCH_PAGE_SIZE`
- Tabel "Pengajuan Cuti Terbaru" dibatasi `RECENT_LEAVE_LIMIT = 5` di frontend (backend `dashboard.controller.ts` sudah `.limit(5)`, ini guard dobel untuk superadmin & admin)

### Delete Admin FK Bug Fix
- `DELETE /api/admins/:id` return 500 — 3 FK nunjuk `users.id` dengan `ON DELETE no action`: `branches.created_by` (NOT NULL), `leave_requests.reviewed_by` (nullable), `leave_history.changed_by` (NOT NULL)
- Dua di antaranya NOT NULL → gak bisa di-SET NULL tanpa hilangin audit trail, jadi hard delete diblokir kalau akun masih kepakai
- Fix: hitung 3 referensi itu, kalau ada → 409 dengan `code: 'HAS_REFERENCES'` + pesan sebut jumlahnya ("2 cabang, 5 riwayat cuti")
- Frontend `admins/+page.svelte`: kalau dapat `HAS_REFERENCES` → tawarkan nonaktifkan akun (`updateAdmin(id, { isActive: false })`), bukan cuma toast error
- `ApiError` simpan body response di `.data`, jadi cek code pakai `e?.data?.code`
- Akun tanpa referensi tetap bisa dihapus permanen seperti biasa

### Delete Branch FK Bug Fix
- `DELETE /api/branches/:id` return 500 — guard lama cuma cek `employees.branchId`, padahal `users.branch_id` dan `leave_requests.branch_id` juga FK ke `branches.id` dengan `ON DELETE no action`
- Fix: tambah 2 guard 409 sebelum delete — cek `users` (akun admin di cabang itu) dan `leave_requests` (riwayat cuti cabang itu), pesan error jelas per kasus
- Catch balikin `error.message` asli, bukan 'Internal server error' generik
- Semua FK di skema ini `ON DELETE no action` → setiap delete parent WAJIB cek/handle child row dulu (employees, branches, leaves udah ditangani)

### Delete Employee FK Bug Fix
- `DELETE /api/employees/:id` return 500 kalau karyawan punya cuti — FK `leave_requests.employee_id → employees.id` dibuat dengan `ON DELETE no action` (D1 enforce FK)
- Fix: cascade manual di controller pakai `db.batch([...])` (1 transaksi D1), urutan `leave_history` → `leave_requests` → `employees`
- `leave_history` dihapus via `inArray(leaveHistory.leaveRequestId, subquery leaveRequests by employeeId)`
- Handler delete sekarang balikin `error.message` asli, bukan 'Internal server error' generik, biar FK error kelihatan
- Pola sama berlaku untuk tabel lain yang punya child rows — `branches` udah aman (diblokir kalau masih ada karyawan)

---

## Deployment

### Cloudflare Pages
- **Project name:** `skage-hris`
- **Domain:** `https://skage-hris.pages.dev`
- **D1 Database:** `neohris-db` (binding name: `DB`)
- **Deploy:** `make deploy`

### Copy D1 Database
```bash
# 1. Export dari database lama
wrangler d1 export neohris-db --remote --output ./dump.sql

# 2. Import ke database baru
wrangler d1 execute NAMA_DB_BARU --remote --file=./dump.sql
```

### Pages Functions Bindings
Di Cloudflare dashboard → Pages → skage-hris → Settings → Functions:
- **D1 database bindings:** Variable name = `DB`, D1 database = `neohris-db`
- **Environment variables:** `JWT_SECRET`, `CORS_ORIGINS`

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
| Delete riwayat cuti | ✅ | ❌ (backend-guarded) |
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

---

## SaaS Architecture Plan (Multi-Tenant)

### Konsep
Setiap company/tenant mendapatkan resource Cloudflare terpisah:
```
1 company = 1 Pages project + 1 Workers + 1 D1 database
```

### Struktur Resource per Company
```
Company "PT Maju Jaya"
├── Pages project:  maju-jaya.skage-hris.com (custom domain)
├── Workers:        maju-jaya-api (Functions)
├── D1 Database:    maju-jaya-db
└── R2 Bucket:      maju-jaya-files (optional)

Company "PT Sejahtera"
├── Pages project:  sejahtera.skage-hris.com
├── Workers:        sejahtera-api
├── D1 Database:    sejahtera-db
└── R2 Bucket:      sejahtera-files (optional)
```

### Arsitektur Overview
```
┌─────────────────────────────────────────────────┐
│              SKAGE HRIS SaaS Platform            │
├─────────────────────────────────────────────────┤
│                                                  │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐      │
│  │ Company A │  │ Company B │  │ Company C │      │
│  │ Pages     │  │ Pages     │  │ Pages     │      │
│  │ Workers   │  │ Workers   │  │ Workers   │      │
│  │ D1 DB     │  │ D1 DB     │  │ D1 DB     │      │
│  └──────────┘  └──────────┘  └──────────┘      │
│                                                  │
├─────────────────────────────────────────────────┤
│  Shared: Codebase (same repo, same build)        │
│  Differences: Only DB binding & env vars         │
└─────────────────────────────────────────────────┘
```

### Deployment Strategy
- **1 Codebase** — satu repo, satu build pipeline
- **Per-Company Deploy** — setiap company deploy ke Pages project sendiri
- **Env-based Config** — `wrangler.toml` / Pages env vars menentuk DB binding
- **Custom Domain** — setiap company bisa pakai subdomain sendiri

### Provisioning Flow (Company Baru)
1. Buat D1 database baru: `wrangler d1 create {company}-db`
2. Jalankan migrasi ke database baru
3. Buat Pages project baru di Cloudflare dashboard
4. Set D1 binding + env vars di Pages project
5. Deploy code ke Pages project baru
6. (Optional) Setup custom domain

### Technology Considerations
- **Codebase:** Tetap satu codebase, build sekali, deploy ke banyak project
- **Database:** D1 per tenant — data isolation sempurna
- **Auth:** JWT per-tenant (company_id di payload)
- **Billing:** Per-tenant usage tracking (D1 queries, R2 storage)
- **Scaling:** Otomatis oleh Cloudflare (Workers + D1 scaling)

### Provisioning Mechanism (Implemented)

Target: sampai ~5 company, pendekatan script-based (bukan Workers for Platforms — overkill di skala ini, revisit kalau company udah puluhan).

- `companies/wrangler.template.toml` — template config per company (D1 binding, CORS_ORIGINS, dll)
- `companies/wrangler.<slug>.toml` — generated config per company (gitignore-able jika database_id dianggap sensitif, saat ini di-commit)
- `companies/registry.json` — daftar semua company yang udah diprovision (slug, db_id, pages_project, domain)
- `scripts/provision-company.sh <slug> "<Company Name>"` — buat D1 db baru + apply migrations remote (dengan approval prompt) + create Pages project + register. Dipanggil via `make provision-company SLUG=x NAME="..."`
- `scripts/deploy-company.sh <slug>` — build + deploy ke 1 company. `make deploy-company SLUG=x`
- `scripts/deploy-all-companies.sh` — build sekali, deploy ke semua company terdaftar. `make deploy-all-companies`

Setelah provision, manual steps: set `JWT_SECRET` via `wrangler pages secret put`, seed superadmin pertama.

### Belum Diimplementasi
- [ ] Billing/subscription management
- [ ] Tenant-aware auth flow (login → detect company) — saat ini tiap company punya domain/pages project terpisah, jadi auth udah terisolasi per-deployment
- [ ] Admin dashboard untuk manage semua companies
- [ ] Monitoring & usage tracking per tenant

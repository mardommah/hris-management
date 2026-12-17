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

### Dropdown Cabang Cuma Muncul 10 Bug Fix
- `branchStore.load({ limit: 100 })` gak jalan: `getFilters()` di-spread terakhir dan bawa `limit: s.limit` (10) → override 100. Filter `search` dari halaman Cabang juga ikut kebawa
- Fix: dropdown cabang (form + filter di `employees/+page.svelte` & `admins/+page.svelte`) pakai `branchService.getAllUnpaginated()` (loop semua halaman, limit 100) ke state lokal `branches`
- `branchStore` sekarang khusus state paginated halaman Cabang — JANGAN dipakai untuk opsi dropdown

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
  - `email`: kolom **opsional**, format validasi jika diisi, unik (409 jika duplikat), kosong = null
  - `is_active`: kolom **opsional**, `aktif|active|1|yes|ya|true` → true, `nonaktif|inactive|0|no|tidak|false` → false, kosong = default true
- Cast lama `as 'permanent' | 'contract' | 'internship'` udah dibuang (enum sebenarnya `pkwtt|pkwt|trainee|parttime`)

### Tabel Karyawan: Tgl Masuk, Masa Kerja, Sisa Cuti
- Kolom baru di `employees/+page.svelte`: `Tgl Masuk` (`formatDate`, locale id-ID), `Masa Kerja` (`formatTenure`), `Sisa Cuti` (`leaveQuota - leaveUsed`, clamp >= 0, tampil `sisa / kuota`)
- `formatTenure` = selisih kalender joinDate → hari ini (tahun/bulan/hari), hitung di frontend, gak ada field baru di API (`joinDate`, `leaveQuota`, `leaveUsed` udah ada di response list)
- Hari negatif → pinjam jumlah hari bulan sebelumnya (`new Date(y, m, 0).getDate()`); bulan negatif → pinjam 1 tahun. Tanggal masuk di masa depan → `-`
- Urutan kolom: NIK, Nama, Cabang, Posisi, Tgl Masuk, Masa Kerja, Sisa Cuti, Status, Aktif — kolom Gender dihapus dari tabel atas permintaan user (field tetap ada di form & API)

### Search Karyawan by Cabang
- `GET /api/employees?search=` sekarang juga cocokkan `branches.name` dan `branches.code` (selain nama, kode karyawan, email)
- Query count (`select count()`) WAJIB ikut `leftJoin(branches)` sama seperti query list — kalau enggak, kondisi `branches.name LIKE` error "no such column" dan pagination total salah
- Placeholder input di `employees/+page.svelte`: "Cari nama, email, kode, cabang..."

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

### Deploy Target (Modular)
Semua target deploy terdaftar di `deploy/targets.json`. Nambah target = edit JSON itu, bukan edit script.

| Target | Tipe | URL |
|---|---|---|
| `skage-hris` (default) | pages | https://skage-hris.pages.dev |
| `neohris` | pages | https://neohris.pages.dev |
| `worker` | worker | worker `neohris` via `wrangler.toml` |

```bash
make deploy-targets            # lihat daftar target
make deploy                    # default → skage-hris
make deploy TARGET=neohris     # target tertentu
make deploy-all                # build sekali, deploy semua (minta konfirmasi)

./scripts/deploy.sh --target worker --skip-build   # pakai dist/ yang ada
```

- `scripts/deploy.sh` baca `deploy/targets.json`, build client + server, lalu `wrangler pages deploy dist --project-name=<project>` (tipe `pages`) atau `wrangler deploy --config <config>` (tipe `worker`)
- Kredensial diambil dari `.env` kalau file-nya ada; di CI diambil dari env (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`)
- Deploy ke >1 target selalu minta konfirmasi interaktif — makanya CI loop `--target` satu-satu pakai `--skip-build`, bukan `--all`
- Binding D1 & `JWT_SECRET` tiap Pages project di-set lewat dashboard, BUKAN dari `wrangler.toml` (wrangler.toml itu config Workers)

**Dua warning yang SELALU muncul saat deploy Pages — dua-duanya aman, jangan dikejar:**
1. `We detected a configuration file at .../wrangler.toml but it is missing the "pages_build_output_dir" field` → wrangler sengaja mengabaikan `wrangler.toml` untuk deploy Pages. Memang benar begitu: file itu config Workers (`main = dist/index.js`), sementara binding Pages diambil dari dashboard. JANGAN tambahkan `pages_build_output_dir` ke `wrangler.toml` — nanti target `worker` yang rusak.
2. `Your working directory is a git repo and has uncommitted changes` → cuma penanda commit, gak ngaruh ke isi deployment. Silence-nya: `--commit-dirty=true`.

**Verifikasi setelah deploy:**
```bash
curl -s -o /dev/null -w "%{http_code}\n" https://<domain>/              # harap 200
curl -s -o /dev/null -w "%{http_code}\n" https://<domain>/api/health     # harap 401
```
`/api/health` sekarang **publik** dan balas **200** `{"api":"ok","db":"ok","status":"active"}` (jalanin `SELECT 1` ke D1). `db: error` → 503. Route protected lain (mis. `/api/dashboard/admin`) tetap 401 tanpa cookie. Yang bahaya: 404 (Functions gak ke-deploy) atau 500.

### Deploy via GitHub Actions
- Workflow: `.github/workflows/deploy.yml`. Default trigger **manual** (`workflow_dispatch`, pilih target: skage-hris | neohris | worker | all)
- Auto-deploy tiap push ke main: hapus komentar blok `push:` di workflow
- Butuh repo secrets: `CLOUDFLARE_API_TOKEN` (permission Cloudflare Pages:Edit + Workers Scripts:Edit), `CLOUDFLARE_ACCOUNT_ID`
- Kedua Pages project (`skage-hris`, `neohris`) statusnya **Direct Upload** (Git Provider: No). Cloudflare gak bisa mengubah project Direct Upload jadi Git-connected — kalau mau integrasi Git native, harus bikin Pages project BARU yang connect ke repo. GitHub Actions di atas menghindari itu: tetap direct upload, tapi dijalankan dari CI

### Resource Cloudflare (terverifikasi 2026-09-09)

| Resource | Nama | Catatan |
|---|---|---|
| Pages project | `skage-hris` | `skage-hris.pages.dev`, **Direct Upload** (Git Provider: No) |
| Pages project | `neohris` | `neohris.pages.dev`, **Direct Upload** |
| Worker | `neohris` | dari `wrangler.toml`, `main = dist/index.js` |
| D1 | `skage-hris` | dipakai `wrangler.toml` |
| D1 | `neohris-db` | |

Cek ulang kapan saja: `bunx wrangler pages project list`, `bunx wrangler d1 list`, `bunx wrangler whoami` (account ID). Jangan tulis ID / account ID / token di file ini.

**Binding D1 per Pages project (terverifikasi 2026-10-08 via Cloudflare API `GET /accounts/{id}/pages/projects/{name}` → `deployment_configs.production.d1_databases`):**
- `skage-hris` → D1 `skage-hris` — sama dengan `wrangler.toml`, jadi `make deploy-db` cuma nutup DB ini
- `neohris` → D1 `neohris-db` — migrasi harus di-apply terpisah: `wrangler d1 migrations apply neohris-db --remote`
- `neohris-db` per 2026-10-08: applied `0000`–`0004` (termasuk `0004_fix_employee_email_index.sql` yang file-nya udah gak ada di repo) + `0006`; `0005` belum
- `wrangler d1 migrations apply neohris-db` gagal pakai `wrangler.toml` (cuma kenal `skage-hris`) → bikin config sementara di luar repo berisi `[[d1_databases]] database_name = "neohris-db"`, `database_id` dari `wrangler d1 list --json`, `migrations_dir` absolut ke `src/server/db/migrations`, lalu `--config <file>`

### Copy D1 Database
```bash
# 1. Export dari database lama
wrangler d1 export neohris-db --remote --output ./dump.sql

# 2. Import ke database baru
wrangler d1 execute NAMA_DB_BARU --remote --file=./dump.sql
```

### Pages Functions Bindings
API disajikan lewat Pages Functions: `functions/api/[[route]].ts` → `handle(app)` dari `src/server/app`. Jadi tiap Pages project bawa backend-nya sendiri, gak ada Worker terpisah yang wajib jalan.

Binding di-set PER Pages project di dashboard → Pages → `<project>` → Settings → Functions:
- **D1 database bindings:** Variable name = `DB`
- **Environment variables:** `JWT_SECRET`, `CORS_ORIGINS`

Karena di-set di dashboard, provisioning Pages project baru selalu butuh langkah manual ini — deploy doang gak cukup, hasilnya 500 pas hit `/api/*`.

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

### Provisioning Mechanism (script lama — sekarang digantikan Owner Console)

Target: sampai ~5 company, pendekatan script-based (bukan Workers for Platforms — overkill di skala ini, revisit kalau company udah puluhan).

- `companies/wrangler.template.toml` — template config per company (D1 binding, CORS_ORIGINS, dll)
- `companies/wrangler.<slug>.toml` — generated config per company (gitignore-able jika database_id dianggap sensitif, saat ini di-commit)
- `companies/registry.json` — daftar semua company yang udah diprovision (slug, db_id, pages_project, domain)
- `scripts/provision-company.sh <slug> "<Company Name>"` — buat D1 db baru + apply migrations remote (dengan approval prompt) + create Pages project + register. Dipanggil via `make provision-company SLUG=x NAME="..."`
- `scripts/deploy-company.sh <slug>` — build + deploy ke 1 company. `make deploy-company SLUG=x`
- `scripts/deploy-all-companies.sh` — build sekali, deploy ke semua company terdaftar. `make deploy-all-companies`

Setelah provision, manual steps: set `JWT_SECRET` via `wrangler pages secret put`, seed superadmin pertama.

### Owner Console (`owner-panel/`)
- Status 2026-10-08: Worker `owner-panel` ter-deploy (URL workers.dev, lihat output `wrangler deploy`), D1 `owner-control-db` dibuat + migrasi applied, Cloudflare Access aktif (Worker access, policy "Cloudflare account members"), secret `CF_ACCOUNT_ID`, `ACCESS_AUD`, `ACCESS_TEAM_DOMAIN` sudah. `ACCESS_TEAM_DOMAIN` disimpan sebagai **secret** (bukan var) supaya gak masuk repo. `CF_API_TOKEN` sudah (account token `cfat_…`, D1 + Pages Edit). Belum: `OWNER_EMAILS`. `GITHUB_TOKEN` **opsional**: kalau gak ada, provisioning selesai sampai Pages project lalu nampilin langkah deploy manual (Actions → Deploy → Run workflow, target `custom`)
- AUD tag Worker access gak kelihatan di dialog "Manage Worker access" — ambil lewat API `GET /accounts/{id}/access/apps` (app `owner-panel - Cloudflare Workers`, field `aud`), pipe langsung ke `wrangler secret put`
- Repo GitHub belum punya secret `CLOUDFLARE_API_TOKEN`/`CLOUDFLARE_ACCOUNT_ID` (per 2026-10-08) → workflow deploy & provisioning step `deploy` gagal sampai di-set
- Satu console untuk semua tenant: daftar tenant, uptime API/DB, log login, subscription (catat bayar, atur tanggal/trial, suspend/resume), audit log, **provisioning tenant baru**. Desain lengkap: `OWNER_PANEL_DESIGN.md`
- Satu repo (bukan repo terpisah) supaya migrasi tenant yang dibundel console selalu satu versi dengan app, dan `subscription.rules.ts` dipakai bareng. Deploy terpisah: Worker `owner-panel`, `owner-panel/wrangler.toml`
- Backend: Hono Worker `owner-panel/src/` — `access.ts` (Cloudflare Access JWT, fail-closed, cek aud+iss+exp + allowlist `OWNER_EMAILS`), `d1-api.ts` (D1 REST API ke DB tenant), `tenants.ts`, `provision.ts`, `probe.ts` (cron `*/5` probe `/api/health`, `5 16 * * *` = 00:05 WITA rollup + retensi), `index.ts` (routes `/api/*`)
- UI: SvelteKit SPA `owner-panel/client` (adapter-static → `client/build`), dipakai Worker via `[assets]` + `run_worker_first = true` → asset UI juga lewat cek Access. Komponen `Modal`/`Button`/`Badge` diimpor dari app tenant lewat alias `$hris` (cuma komponen yang gak import `$lib`), Tailwind pakai config app tenant sebagai preset
- Control DB `owner-control-db` (`owner-panel/migrations/`): `tenants`, `health_checks` (7 hari), `uptime_daily`, `incidents` (dibuka setelah 3 probe gagal), `payments`, `owner_audit_log`. **Tanggal subscription TIDAK disimpan di sini** — sumber kebenaran `system_settings` di D1 tenant, console baca/tulis langsung
- Urutan tulis: D1 tenant dulu, baru control DB / audit. Gagal di tenant → gak ada yang dicatat
- Bayar: perpanjang dari `max(period_end, sekarang)` + N bulan (`addMonths`, clamp akhir bulan). Tanggal manual = 23:59:59 WITA
- Tenant lama (neohris, skage): "Daftarkan Tenant Lama" — resource gak diubah, ID D1 dicari by name, ditolak kalau tabel `0006` belum ada
- Provisioning tenant baru (`provision.ts`), idempotent per langkah, retry lewat "Lanjutkan provisioning": D1 `<slug>-hris-db` → migrasi (bundle `owner-panel/src/generated/tenant-migrations.ts`, dicatat di `d1_migrations` format wrangler) → superadmin (password acak, tampil SEKALI, hash PBKDF2 `crypto.utils`) → trial di `system_settings` (cuma key yang belum ada) → Pages project `<slug>-hris` + binding `DB` + `JWT_SECRET` acak + `CORS_ORIGINS` + `ENVIRONMENT` → trigger GitHub Actions `deploy.yml` (`target=custom`, `project=<slug>-hris`)
- Deploy GitHub Actions ngambil code dari branch `main` di GitHub → perubahan harus di-push dulu, kalau enggak tenant baru dapat code lama
- Generated bundle di-gitignore; `make owner-build` regenerate. Diverifikasi 2026-10-08: skema DB baru dari bundle identik dengan `neohris-db` (28 objek)
- Secrets Worker (`wrangler secret put` di `owner-panel/`): `CF_ACCOUNT_ID`, `CF_API_TOKEN` (D1:Edit + Pages:Edit), `ACCESS_AUD`, `GITHUB_TOKEN` (fine-grained PAT, Actions:write repo ini), `GITHUB_REPO`. Vars: `ACCESS_TEAM_DOMAIN`, `OWNER_EMAILS`
- Dev lokal: `make owner-dev` → http://localhost:8788, bypass Access pakai `DEV_OWNER_EMAIL` HANYA kalau host localhost; control DB lokal, tapi akses DB tenant lewat D1 API ke remote (nyata!)
- `scripts/deploy.sh --project <name>`: deploy ke Pages project di luar `targets.json`. Workflow input `project` dilewatkan via `env`, bukan interpolasi `${{ }}` di shell (cegah injection)

### Halaman Blokir Tenant (suspend / langganan habis)
- `src/client/src/lib/stores/subscription.store.ts` load `/api/subscription` (plain fetch, biar gak circular dengan `api.ts`) + simpan Ray ID dari header `cf-ray`
- `api.ts` reload store kalau error `code` ∈ `SUBSCRIPTION_READ_ONLY|SUBSCRIPTION_EXPIRED|TENANT_SUSPENDED`
- `+layout.svelte`: load status dulu di `onMount`; kalau `suspended` → render `SubscriptionBlocked.svelte` dan SKIP `refreshUser` (kalau enggak, `/api/auth/me` 402 bikin auth ke-clear). `read_only` → banner merah untuk semua user; ≤7 hari → banner kuning khusus superadmin
- `SubscriptionBlocked.svelte` = tampilan gaya Cloudflare error page (adaptasi https://github.com/donlon/cloudflare-error-page, MIT, lisensi di `suspended-page/LICENSE.txt`), dirender di `<iframe sandbox srcdoc>` karena CSS aslinya pakai nama class mirip Tailwind (`w-1/2`, `mx-auto`) yang bakal bentrok. Teks Indonesia, node yang error = **Aplikasi** (bukan Cloudflare) supaya gak menyesatkan. Semua nilai dinamis di-escape
- Script `bun run check` di `src/client` udah rusak dari dulu (gak ada `tsconfig.json`) → pakai `bunx svelte-check --tsconfig ./.svelte-kit/tsconfig.json`; baseline 10 error lama

### Subscription Guard (sisi tenant, implemented)
- Migrasi `0006_subscription_login_events.sql` (tulis manual, `meta/` di-gitignore): tabel `login_events`, `system_settings`, kolom `users.last_login_at`. Applied ke `neohris-db` dan `skage-hris` (2026-10-08, dua-duanya ter-deploy code baru)
- Logika status: `src/server/modules/subscription/subscription.status.ts` → `computeState()` (pure, ada unit test di `tests/unit/subscription-status.test.ts`) + `getSubscriptionState()` (cache per isolate 30 detik, **fail-open**: D1 error / tabel belum ada → `active`)
- `period_end` kosong = `plan: 'unmanaged'` = selalu active. Migrasi sengaja gak seed `period_end` → tenant lama gak keblokir sampai owner set tanggal
- Middleware `src/server/middleware/subscription-guard.ts`, dipasang `app.use('/api/*')` setelah rateLimit. Selalu lolos: `/api`, `/api/health`, `/api/subscription`, `/api/auth/logout`, OPTIONS. `read_only` → selain GET/HEAD + `/api/auth/*` balas 402 `SUBSCRIPTION_READ_ONLY`. `suspended` → 402 `SUBSCRIPTION_EXPIRED` atau 503 `TENANT_SUSPENDED` (kalau `manual_override`)
- Login diblokir subscription dicatat di middleware (`failure_reason: 'suspended'`), login lain dicatat di `auth.controller.ts` via `recordLoginEvent()` (`modules/auth/login-events.ts`, pakai `waitUntil`, error ditelan biar gak ganggu login)
- Endpoint publik: `GET /api/health`, `GET /api/subscription` (`modules/subscription/subscription.controller.ts`)
- Set status manual (sebelum owner panel ada), butuh approval karena `--remote`:
  `wrangler d1 execute <db> --remote --command "INSERT INTO system_settings(key,value,updated_at) VALUES('period_end','<unix>',unixepoch()) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at"`

### Rancangan Alternatif: Single Deployment (future development, belum dikerjakan)
- `SINGLE_DEPLOYMENT_SAAS_DESIGN.md` — 1 Worker (static assets + API) + 1 D1 bersama untuk semua tenant, tenant dari subdomain `<slug>.<domain>`, `tenant_id` di semua tabel, subscription pindah ke tabel `tenants` (`computeState()` dipakai ulang), provisioning = 1 INSERT
- Belum diputuskan: domain utama, rencana migrasi data `neohris-db`/`skage-hris`

### Belum Diimplementasi
- [ ] Owner console: var `OWNER_EMAILS`, GitHub repo secrets `CLOUDFLARE_API_TOKEN`/`CLOUDFLARE_ACCOUNT_ID` (opsional `GITHUB_TOKEN`)
- [ ] Daftarkan `skage-hris` di console (migrasi + deploy udah, 2026-10-08)
- [ ] Payment gateway / invoice otomatis
- [ ] Tenant-aware auth flow (login → detect company) — saat ini tiap company punya domain/pages project terpisah, jadi auth udah terisolasi per-deployment
- [ ] Admin dashboard untuk manage semua companies
- [ ] Monitoring & usage tracking per tenant

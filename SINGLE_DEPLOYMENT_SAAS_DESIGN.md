# Rancangan Arsitektur SaaS: Satu Deployment untuk Semua Tenant

Status: **rancangan untuk future development** — arsitektur aktif tetap 1 tenant = 1 Pages + 1 D1 · 2026-10-08

Dokumen ini mengusulkan pengganti model sekarang (`1 company = 1 Pages project + 1 D1`, diprovision Owner Console) dengan model **satu deployment melayani semua tenant**. Konsep subscription yang sudah ada (`computeState()`, subscription guard, halaman blokir, Owner Console) tetap dipakai — yang berubah adalah *di mana* data tenant tinggal dan *bagaimana* request dikenali milik tenant mana.

---

## 1. Ringkasan Keputusan

| Aspek | Sekarang (multi-deployment) | Usulan (single deployment) |
|---|---|---|
| Frontend + API | 1 Pages project per tenant | **1 Worker** (static assets + Hono API) |
| Database | 1 D1 per tenant | **1 D1 bersama**, semua tabel punya `tenant_id` |
| Identifikasi tenant | Dari deployment (domain = project) | Dari **subdomain**: `<slug>.app.com` |
| Subscription | `system_settings` di D1 tenant | Kolom di tabel `tenants` |
| Provisioning | Buat D1 + migrasi + Pages project + deploy (6 langkah, API Cloudflare + GitHub) | **1 `INSERT`** ke `tenants` + superadmin pertama |
| Deploy code | N deploy (`deploy-all-companies`) | **1 deploy** |
| Migrasi DB | N kali (per D1) | **1 kali** |
| Isolasi data | Fisik (DB terpisah) | Logis (`WHERE tenant_id = ?`) — wajib disiplin, lihat §5 |

Alasan utama: biaya operasional sekarang tumbuh linear per tenant (deploy, migrasi, binding manual di dashboard, secret per project). Dengan single deployment, tenant ke-100 sama murahnya dengan tenant ke-2.

---

## 2. Gambaran Arsitektur

```
                    *.app.com  (wildcard DNS, proxied)
                              │
                              ▼
┌───────────────────────────────────────────────────────────┐
│ Worker "hris"  (route: *.app.com/*)                        │
│                                                            │
│  ┌─────────────┐   bukan /api/*   ┌────────────────────┐  │
│  │  router     │ ───────────────▶ │ Static Assets (SPA)│  │
│  └─────┬───────┘                  └────────────────────┘  │
│        │ /api/*                                            │
│        ▼                                                   │
│  cors → rateLimit → tenantResolver → subscriptionGuard     │
│        → auth (JWT, cek tid == tenant) → controllers       │
│                                   │                        │
└───────────────────────────────────┼────────────────────────┘
                                    ▼
                     ┌──────────────────────────────┐
                     │ D1 "hris-db" (shared)         │
                     │ tenants, users, branches,     │
                     │ employees, leave_*, ...       │
                     │ (semua punya tenant_id)       │
                     └──────────────▲───────────────┘
                                    │ binding sama
┌───────────────────────────────────┴───────────────────────┐
│ Worker "owner-panel" (Cloudflare Access)                   │
│ CRUD tenants, subscription, payments, audit, uptime        │
└───────────────────────────────────────────────────────────┘
```

### Kenapa Worker + Static Assets, bukan Pages

- Pages **tidak mendukung wildcard custom domain** (`*.app.com`). Worker route mendukung `*.app.com/*`.
- Worker dengan `[assets]` sudah bisa menyajikan SPA SvelteKit (adapter-static) + API dalam satu deployment — persis pola yang sudah dipakai `owner-panel`.
- Kalau tetap mau Pages: frontend di Pages pakai path-based tenant (`app.com/t/<slug>`), API Worker terpisah. Lebih rumit, tidak direkomendasikan.

`wrangler.toml` (sketsa):

```toml
name = "hris"
main = "dist/index.js"
compatibility_date = "2026-09-01"

[assets]
directory = "src/client/build"
not_found_handling = "single-page-application"
run_worker_first = ["/api/*"]

routes = [{ pattern = "*.app.com/*", zone_name = "app.com" }]

[[d1_databases]]
binding = "DB"
database_name = "hris-db"
migrations_dir = "src/server/db/migrations"
```

DNS: record wildcard `*` (proxied) ke `100::` (AAAA dummy) supaya semua subdomain masuk ke Worker route.

---

## 3. Resolusi Tenant

### Strategi: subdomain

`maju-jaya.app.com` → `slug = "maju-jaya"` → lookup `tenants`.

Alternatif yang ditolak:
- **Path-based** (`app.com/maju-jaya/...`): routing SvelteKit dan semua `fetch` frontend harus sadar prefix; cookie tidak terisolasi per tenant.
- **Login pakai email lalu pilih tenant**: butuh email unik global atau UI pilih workspace; tidak mendukung custom domain per tenant.

### Middleware `tenantResolver`

Dipasang di `app.ts` setelah `rateLimit`, sebelum `subscriptionGuard`:

```ts
// src/server/middleware/tenant-resolver.ts
export const tenantResolver = createMiddleware(async (c, next) => {
  const host = new URL(c.req.url).hostname;
  const tenant = await getTenantByHost(c.env.DB, host); // cache per isolate 30 detik
  if (!tenant) return c.json({ success: false, code: 'TENANT_NOT_FOUND' }, 404);
  c.set('tenant', tenant);
  await next();
});
```

`getTenantByHost`:
1. Kalau host berakhiran `.app.com` → ambil label pertama sebagai slug.
2. Selain itu → cari di `tenants.custom_domain` (opsional, lihat §9).
3. Cache di `Map` per isolate (TTL 30 detik), sama seperti cache `getSubscriptionState()` sekarang. Suspend dari owner panel efektif maksimal 30 detik kemudian — sama dengan perilaku sekarang.

Endpoint yang selalu lolos tanpa tenant: `GET /api/health` (tetap cek DB global).

---

## 4. Skema Database

### Tabel baru: `tenants`

Menggantikan `system_settings` per-DB dan sebagian `tenants` di control DB owner panel.

```sql
CREATE TABLE tenants (
  id               TEXT PRIMARY KEY,
  slug             TEXT NOT NULL UNIQUE,      -- subdomain
  name             TEXT NOT NULL,
  custom_domain    TEXT UNIQUE,               -- opsional
  plan             TEXT NOT NULL DEFAULT 'trial',
  period_end       INTEGER,                   -- unix detik; NULL = unmanaged
  grace_days       INTEGER NOT NULL DEFAULT 7,
  manual_override  TEXT NOT NULL DEFAULT '',  -- '' | 'suspended'
  suspended_reason TEXT,
  created_at       INTEGER NOT NULL,
  updated_at       INTEGER NOT NULL
);
```

Kolom subscription sama persis dengan key `system_settings` sekarang, jadi `computeState()` dipakai ulang tanpa diubah — hanya sumber input-nya yang pindah.

### Kolom `tenant_id` di semua tabel bisnis

| Tabel | Perubahan |
|---|---|
| `users` | `tenant_id NOT NULL` · unique `email` → unique `(tenant_id, email)` |
| `branches` | `tenant_id NOT NULL` · unique `code` → unique `(tenant_id, code)` |
| `employees` | `tenant_id NOT NULL` · unique `employee_code`, `email` → `(tenant_id, employee_code)`, `(tenant_id, email)` |
| `leave_requests` | `tenant_id NOT NULL` · index `(tenant_id, status)`, `(tenant_id, submitted_at)` |
| `leave_history` | `tenant_id NOT NULL` (denormalisasi, supaya query audit tidak perlu join) |
| `login_events` | `tenant_id NOT NULL` · index `(tenant_id, created_at)` |
| `system_settings` | **dihapus**, pindah ke `tenants` |

Aturan:
- `tenant_id` jadi **kolom pertama di setiap index** yang dipakai list/search, supaya query per tenant tetap index scan, bukan full scan lintas tenant.
- ID baris (`id`) tetap global unik (UUID), jadi FK antar tabel tidak berubah.
- Semua FK tetap `ON DELETE no action` — pola guard 409 yang sudah ada tetap berlaku.

---

## 5. Isolasi Data (bagian paling kritis)

Dengan DB bersama, satu query yang lupa `WHERE tenant_id` = kebocoran data antar perusahaan. D1/SQLite tidak punya Row-Level Security, jadi isolasi harus dipaksa di kode.

### 5.1 Sumber `tenant_id` hanya dari server

- `tenant_id` **selalu** dari `c.get('tenant').id` (hasil resolusi host). Tidak pernah dari body, query string, atau header buatan client.
- JWT membawa klaim `tid`. Middleware auth menolak (401) kalau `payload.tid !== c.get('tenant').id` — mencegah token tenant A dipakai di subdomain tenant B.

### 5.2 Helper scoped query

Semua controller memakai helper, bukan `drizzle(c.env.DB)` mentah:

```ts
// src/server/db/scoped.ts
export function scoped(c: Context) {
  const tid = c.get('tenant').id;
  const db = drizzle(c.env.DB, { schema });
  return {
    db,
    tid,
    // dipakai di setiap where: and(byTenant(employees), eq(employees.id, id))
    byTenant: <T extends { tenantId: Column }>(t: T) => eq(t.tenantId, tid),
  };
}
```

- Insert: `tenantId: tid` wajib (kolom `NOT NULL` tanpa default → lupa = error, bukan data nyasar).
- Update/delete: `where(and(byTenant(table), eq(table.id, id)))` — kalau id milik tenant lain, hasilnya 0 baris → 404, bukan update lintas tenant.
- Subquery & `db.batch()` (cascade delete karyawan/cuti) juga wajib scoped.

### 5.3 Pagar pengaman

1. **Lint/grep di CI**: tolak `drizzle(` di luar `src/server/db/`.
2. **Test isolasi** (`tests/integration/tenant-isolation.test.ts`): seed 2 tenant, untuk setiap endpoint coba baca/ubah/hapus resource tenant lain → harus 404. Test ini wajib hijau sebelum merge.
3. **Cookie host-only**: `auth_token` di-set **tanpa** atribut `Domain`, jadi cookie `a.app.com` tidak terkirim ke `b.app.com`.
4. **Rate limit per tenant**: key rate limit = `tenant_id + ip`, supaya satu tenant tidak menghabiskan kuota tenant lain.

---

## 6. Subscription

Alur sama seperti sekarang, hanya sumber datanya pindah:

```
tenantResolver → c.set('tenant', row tenants)
subscriptionGuard → computeState(tenant)  ← fungsi pure yang sudah ada
```

- `getSubscriptionState()` tidak lagi query `system_settings`; ambil dari `c.get('tenant')` (sudah ter-cache bersama resolusi tenant).
- **Fail-open tetap**: DB error saat resolusi → bukan blokir subscription, tapi 503 (karena tanpa tenant memang tidak bisa melayani).
- Kode error, endpoint publik `/api/subscription`, halaman `SubscriptionBlocked.svelte`, banner read-only/≤7 hari: **tidak berubah**.
- Tenant `TENANT_NOT_FOUND` → frontend tampilkan halaman "Workspace tidak ditemukan" (varian baru dari `SubscriptionBlocked`).

---

## 7. Owner Console

Owner Console jadi jauh lebih sederhana:

| Fitur | Sekarang | Usulan |
|---|---|---|
| Baca/tulis subscription | D1 REST API ke DB tenant | `UPDATE tenants` via binding langsung |
| Provisioning | `provision.ts` 6 langkah (D1, migrasi, Pages, binding, GitHub Actions) | Transaksi: `INSERT tenants` + `INSERT users` (superadmin, password acak tampil sekali) |
| Migrasi tenant | Bundle `tenant-migrations.ts` per DB | Tidak perlu — satu migrasi untuk semua |
| Uptime probe | Probe `/api/health` per domain | Satu probe untuk deployment; per tenant cukup cek tenant aktif |
| Token Cloudflare / GitHub | `CF_API_TOKEN`, `GITHUB_TOKEN` | **Tidak dibutuhkan** |

Owner panel tetap **Worker terpisah** di belakang Cloudflare Access, dengan binding ke D1 `hris-db` yang sama. Dipisah supaya batas keamanan Access tetap jelas — app tenant tidak pernah punya route owner.

Tabel control DB yang masih relevan (`payments`, `owner_audit_log`, `health_checks`, `incidents`) bisa dipindah ke `hris-db` atau tetap di `owner-control-db`. Rekomendasi: **pindah** ke `hris-db` supaya `payments.tenant_id` bisa FK ke `tenants.id` dan update subscription + catat pembayaran bisa dalam satu `db.batch()` (sekarang dua DB, urutan tulis harus dijaga manual).

---

## 8. Batas & Skala

| Batas | Nilai | Dampak |
|---|---|---|
| Ukuran D1 per database | 10 GB | HRIS ~ ratusan KB–beberapa MB per tenant → ribuan tenant muat |
| Throughput D1 | Satu DB = satu instance, query diproses berurutan | Beban HRIS rendah (CRUD karyawan/cuti); cukup untuk ratusan tenant aktif |
| Time Travel / restore | Per database | **Restore satu tenant tidak bisa langsung** — restore ke DB sementara lalu salin baris tenant itu |

### Jalan keluar kalau suatu saat kepenuhan (jangan dibangun sekarang)

Sharding statis tanpa memecah deployment: tambah binding `DB_1`, `DB_2`, ...; kolom `tenants.shard`; `scoped(c)` pilih binding sesuai shard. Tabel `tenants` tetap di `DB` utama. Tetap satu Worker, satu deploy.

Alternatif lain: **Durable Object SQLite per tenant** (isolasi fisik, jumlah tak terbatas, satu Worker). Dicatat sebagai opsi, tidak direkomendasikan sekarang: Drizzle + query yang ada harus diadaptasi, dan tidak ada akses SQL langsung untuk debugging/owner panel.

---

## 9. Custom Domain (opsional, fase belakangan)

Untuk tenant yang mau `hris.majujaya.co.id`: Cloudflare for SaaS (Custom Hostnames) di zone `app.com`, fallback origin ke Worker. `tenantResolver` sudah mendukung lookup `custom_domain`. Tidak perlu deployment baru.

---

## 10. Perbandingan Opsi Isolasi

| | D1 per tenant (sekarang) | **D1 bersama + `tenant_id`** (usulan) | DO SQLite per tenant |
|---|---|---|---|
| Isolasi data | Fisik | Logis (kode) | Fisik |
| Deployment | N | 1 | 1 |
| Migrasi | N kali | 1 kali | Lazy per DO saat diakses |
| Provisioning | Lambat, banyak API | 1 INSERT | 1 INSERT |
| Query lintas tenant (laporan owner) | Loop D1 API | 1 SQL | Loop DO |
| Restore 1 tenant | Mudah | Manual | Mudah |
| Perubahan kode | — | Sedang (tambah scope di semua query) | Besar |
| Risiko utama | Ops overhead | Lupa filter `tenant_id` | Kompleksitas |

---

## 11. Rencana Migrasi

1. **Skema** — migrasi baru: tabel `tenants`, kolom `tenant_id` (nullable dulu), index komposit baru.
2. **Kode** — `tenantResolver`, helper `scoped()`, klaim `tid` di JWT, ganti semua query di 8 modul (`auth`, `admins`, `branches`, `dashboard`, `employees`, `leave`, `subscription`, `users`), cookie host-only, rate limit per tenant. Tambah test isolasi.
3. **Deployment baru** — Worker `hris` + D1 `hris-db` + wildcard DNS. Deploy kosong, buat tenant uji via owner panel, jalankan test isolasi end-to-end.
4. **Pindah data tenant lama** (per tenant, `neohris-db` lalu `skage-hris`):
   - `wrangler d1 export <db> --remote` → tambah `tenant_id` di setiap `INSERT` (script konversi) → import ke `hris-db`.
   - `system_settings` → baris `tenants`.
   - Arahkan domain lama (`neohris.pages.dev`, `skage-hris.pages.dev`) ke halaman redirect ke `<slug>.app.com`.
   - Semua user login ulang (JWT lama tanpa `tid` ditolak).
5. **Finalisasi** — `tenant_id` jadi `NOT NULL`, hapus `system_settings`, hapus `provision.ts`, `tenant-migrations` bundle, `deploy/targets.json` target lama, script `provision-company.sh`/`deploy-*-companies.sh`.

Setiap langkah yang menyentuh D1 remote (`migrations apply`, `execute --remote`, import) **butuh persetujuan eksplisit** sesuai aturan di `CLAUDE.md`.

---

## 12. Pertanyaan Terbuka

- **Domain utama**: `app.com` di atas placeholder — domain apa yang dipakai? Harus zone di Cloudflare (wildcard route butuh zone, bukan `*.workers.dev`).
- **Email unik global atau per tenant?** Usulan: per tenant `(tenant_id, email)` — orang yang sama boleh jadi admin di dua perusahaan dengan akun terpisah.
- **Data tenant yang berhenti langganan**: berapa lama disimpan sebelum dihapus (`DELETE ... WHERE tenant_id = ?`)? Perlu fitur export data per tenant sebelum dihapus.
- **Tenant yang butuh isolasi fisik** (mis. klien enterprise dengan syarat kontrak): pakai jalur sharding §8 dengan shard khusus.

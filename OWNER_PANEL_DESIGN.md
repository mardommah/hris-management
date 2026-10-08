# Owner Control Panel — Skema Desain

Status: **diimplementasi** (`owner-panel/`), belum di-deploy. Ringkasan implementasi + konvensi ada di CLAUDE.md → "Owner Console".

Perubahan dari draft ini saat implementasi:
- Tabel `subscriptions` di control DB **dihapus** — tanggal langganan cuma ada di `system_settings` D1 tenant, console baca/tulis langsung (gak ada data yang bisa beda/telat sinkron).
- Tambah **provisioning tenant baru** dari console (D1 → migrasi → superadmin → trial → Pages project → deploy via GitHub Actions).
- UI pakai SvelteKit (`owner-panel/client`), bukan HTML statis.
- Halaman blokir tenant pakai gaya Cloudflare error page.

Tujuan: satu panel untuk owner platform (bukan superadmin tenant) yang bisa:
1. Tracking login user di semua tenant
2. Monitor uptime API + database tiap tenant
3. Pause (suspend) tenant/database
4. Subscription per tenant: trial → aktif → grace (read-only) → terminated (diblokir, data tetap). Detail di §8.

---

## 0. Fakta penting dulu

- **D1 gak punya fitur "pause".** Cloudflare gak sediakan API untuk stop/start D1 database. Jadi "pause database" = **suspend di level aplikasi**: flag status per tenant, middleware tolak semua request `/api/*` dengan 503. Data aman, gak dihapus, bisa di-resume kapan saja.
- **D1 gak punya metrik uptime bawaan.** Uptime harus diukur sendiri lewat health probe berkala (Cron Trigger).
- Login tracking sekarang **belum ada sama sekali** — `POST /api/auth/login` (`auth.controller.ts:34`) gak nyatat apa-apa.

---

## 1. Arsitektur

```
                    ┌───────────────────────────────┐
  Owner (browser) ─▶│  owner-panel (Worker baru)    │
   via Cloudflare   │  - UI + API /owner/*          │
   Access (SSO)     │  - Cron tiap 5 menit          │
                    │  - Binding: CONTROL_DB (D1)   │
                    │  - Secret: CF_API_TOKEN       │
                    └──────┬─────────────┬──────────┘
                           │             │
          HTTP probe       │             │  Cloudflare D1 REST API
          GET /api/health  │             │  (query lintas tenant)
                           ▼             ▼
            ┌──────────────────┐  ┌──────────────────┐
            │ Tenant A (Pages) │  │ Tenant A D1      │
            │ middleware cek   │◀─│ system_settings  │
            │ tenant_status    │  │ login_events     │
            └──────────────────┘  └──────────────────┘
            (sama untuk tenant B, C, ...)
```

Keputusan:
- **Worker terpisah** (`owner-panel`), bukan route di app tenant. Alasan: app tenant di-deploy ke tiap company — owner panel gak boleh ikut ke-deploy ke tenant.
- **Data login tetap di D1 tenant masing-masing** (isolasi data per tenant tetap terjaga). Owner panel baca lewat D1 REST API (`POST /accounts/{account_id}/d1/database/{db_id}/query`). Untuk ≤5 tenant, fan-out query ini murah.
- **Flag suspend disimpan di D1 tenant** (tabel `system_settings`), ditulis owner panel via D1 REST API. Gak perlu binding baru (KV dll) di tiap Pages project → gak nambah langkah manual di dashboard.
- **Auth owner pakai Cloudflare Access** (Zero Trust, gratis ≤50 user) di depan domain owner-panel. Gak bikin sistem login/role baru, gak nyampur dengan `superadmin` tenant.

---

## 2. Skema Database

### 2a. CONTROL_DB (D1 baru, khusus owner panel)

```sql
-- Daftar tenant. Menggantikan/melengkapi companies/registry.json
CREATE TABLE tenants (
  slug              TEXT PRIMARY KEY,           -- 'maju-jaya'
  name              TEXT NOT NULL,              -- 'PT Maju Jaya'
  d1_database_id    TEXT NOT NULL UNIQUE,
  d1_database_name  TEXT NOT NULL,
  pages_project     TEXT NOT NULL,
  base_url          TEXT NOT NULL,              -- 'https://maju-jaya-hris.pages.dev'
  status            TEXT NOT NULL DEFAULT 'active'
                    CHECK (status IN ('active','suspended')),
  suspended_at      INTEGER,                    -- unix seconds
  suspended_reason  TEXT,
  created_at        INTEGER NOT NULL,
  updated_at        INTEGER NOT NULL
);

-- Hasil probe mentah (retensi 7 hari, dihapus cron)
CREATE TABLE health_checks (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  tenant_slug  TEXT NOT NULL REFERENCES tenants(slug),
  checked_at   INTEGER NOT NULL,
  api_ok       INTEGER NOT NULL,    -- 0/1: GET /api/health balas 200
  db_ok        INTEGER NOT NULL,    -- 0/1: health endpoint sukses SELECT 1
  http_status  INTEGER,
  latency_ms   INTEGER,
  error        TEXT
);
CREATE INDEX health_checks_tenant_time_idx ON health_checks(tenant_slug, checked_at);

-- Rollup harian untuk grafik uptime jangka panjang (simpan permanen)
CREATE TABLE uptime_daily (
  tenant_slug     TEXT NOT NULL REFERENCES tenants(slug),
  date            TEXT NOT NULL,     -- 'YYYY-MM-DD' (WITA/WIB, tetapkan satu)
  checks_total    INTEGER NOT NULL,
  api_ok_count    INTEGER NOT NULL,
  db_ok_count     INTEGER NOT NULL,
  avg_latency_ms  INTEGER,
  PRIMARY KEY (tenant_slug, date)
);

-- Insiden: dibuka saat N probe gagal berturut-turut, ditutup saat pulih
CREATE TABLE incidents (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  tenant_slug  TEXT NOT NULL REFERENCES tenants(slug),
  kind         TEXT NOT NULL CHECK (kind IN ('api_down','db_down')),
  started_at   INTEGER NOT NULL,
  resolved_at  INTEGER,
  last_error   TEXT
);
CREATE INDEX incidents_open_idx ON incidents(tenant_slug, resolved_at);

-- Audit setiap aksi owner (suspend/resume dll) — wajib, aksi ini berdampak ke tenant
CREATE TABLE owner_audit_log (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_email  TEXT NOT NULL,       -- dari header Cf-Access-Authenticated-User-Email
  action       TEXT NOT NULL,       -- 'tenant.suspend' | 'tenant.resume' | ...
  tenant_slug  TEXT REFERENCES tenants(slug),
  detail       TEXT,                -- JSON
  created_at   INTEGER NOT NULL
);
```

### 2b. Tambahan di D1 tiap tenant (migrasi baru di `src/server/db/migrations`)

```sql
-- Log login (sukses & gagal). Retensi 90 hari.
CREATE TABLE login_events (
  id              TEXT PRIMARY KEY,
  user_id         TEXT REFERENCES users(id) ON DELETE SET NULL,  -- null kalau email gak dikenal
  email           TEXT NOT NULL,
  success         INTEGER NOT NULL,          -- 0/1
  failure_reason  TEXT,                      -- 'invalid_credentials' | 'inactive' | 'suspended'
  ip              TEXT,                      -- header CF-Connecting-IP
  country         TEXT,                      -- c.req.raw.cf?.country
  user_agent      TEXT,
  created_at      INTEGER NOT NULL
);
CREATE INDEX login_events_created_idx ON login_events(created_at);
CREATE INDEX login_events_user_idx    ON login_events(user_id, created_at);

-- Kolom ringkas biar list user bisa tampil "terakhir login" tanpa join
ALTER TABLE users ADD COLUMN last_login_at INTEGER;

-- Key-value setting sistem. Hanya ditulis owner panel via D1 REST API,
-- tidak ada endpoint tenant yang bisa mengubahnya.
CREATE TABLE system_settings (
  key         TEXT PRIMARY KEY,
  value       TEXT NOT NULL,
  updated_at  INTEGER NOT NULL
);
-- Key yang dipakai:
--   'plan'              'trial' | nama paket berbayar
--   'period_end'        unix seconds, akhir masa trial / masa bayar
--   'grace_days'        angka, default '7'
--   'manual_override'   '' | 'suspended'   (suspend manual owner, menang atas tanggal)
--   'suspended_reason'  teks, ditampilkan ke tenant
-- Tidak ada seed. Key yang belum ada pakai default di code:
--   plan='unmanaged', period_end=null (= selalu active), grace_days=7, manual_override=''
```

Tanpa `period_end` tenant berstatus `unmanaged` (selalu active), jadi migrasi aman untuk tenant lama. Tenant baru dapat trial dengan di-set `plan='trial'` + `period_end` saat provisioning.

Catatan FK: `login_events.user_id` sengaja `ON DELETE SET NULL` — kalau enggak, delete admin (`admins.controller.ts`) kena masalah FK yang sama kayak `leave_history` (lihat "Delete Admin FK Bug Fix" di CLAUDE.md).

---

## 3. Perubahan di App Tenant

| Bagian | Perubahan |
|---|---|
| `auth.controller.ts` login | Insert `login_events` di setiap cabang hasil (email gak ada, akun nonaktif, password salah, sukses). Sukses → update `users.last_login_at`. Insert pakai `c.executionCtx.waitUntil()` supaya gak nambah latency response. |
| `app.ts` — route baru `GET /api/health` | **Publik** (di luar `protectedRoutes`). Jalankan `SELECT 1` ke D1, balas `{ api: 'ok', db: 'ok'\|'error', status: 'active'\|'suspended' }`. Gak bocorin data apa pun. |
| `app.ts` — middleware `tenantStatus` | Pasang setelah `rateLimit`, sebelum `authRoutes`. Baca `system_settings`, **cache di memory isolate 30 detik** (biar gak nambah 1 query D1 per request), hitung status pakai aturan §8. `read_only` → method selain GET/HEAD balas `402 { code: 'SUBSCRIPTION_READ_ONLY' }` (kecuali `/api/auth/*`). `suspended` → semua `/api/*` balas `402 { code: 'SUBSCRIPTION_EXPIRED' }` atau `503 { code: 'TENANT_SUSPENDED' }` (manual), kecuali `/api/health` dan `GET /api/subscription`. Gagal baca D1 → fail-open (lanjut), biar gangguan D1 gak kebaca sebagai "belum bayar". |
| Endpoint `GET /api/subscription` | Publik. Balas `{ plan, status, periodEnd, daysLeft, graceEndsAt, reason }` untuk banner & halaman blokir. Gak ada data sensitif. |
| Frontend | Banner di layout saat `daysLeft <= 7` atau `read_only`. Error `SUBSCRIPTION_*` / `TENANT_SUSPENDED` → halaman blokir "Langganan berakhir, hubungi admin" (pakai data `/api/subscription`). |

Konsekuensi: setelah suspend/resume, efek penuh paling lama **30 detik** (TTL cache). Kalau perlu instan, turunkan TTL — trade-off-nya lebih banyak query D1.

Catatan: CLAUDE.md nyebut `/api/health` sekarang balas 401 sebagai tanda Functions hidup. Setelah endpoint ini dibuat, ekspektasi verifikasi deploy berubah jadi **200**.

---

## 4. Owner Panel (Worker `owner-panel`)

### Cron (`*/5 * * * *`)
1. Untuk tiap tenant di `tenants`: `GET {base_url}/api/health` dengan timeout 10 detik → insert `health_checks`.
2. 3 kali gagal berturut-turut → buka `incidents`; probe sukses → tutup insiden yang terbuka.
3. Sekali sehari (run pertama setelah 00:00): rollup ke `uptime_daily`, hapus `health_checks` > 7 hari, dan via D1 API hapus `login_events` > 90 hari di tiap tenant.

Uptime % = `api_ok_count / checks_total` (dan `db_ok_count / checks_total`) dari `uptime_daily`. Tenant berstatus `suspended` dikecualikan dari hitungan (bukan downtime).

### API

| Method | Path | Fungsi |
|---|---|---|
| GET | `/owner/tenants` | List tenant + status + uptime 24j/7h/30h + insiden terbuka |
| GET | `/owner/tenants/:slug/uptime?days=30` | Data grafik dari `uptime_daily` + `health_checks` terbaru |
| GET | `/owner/tenants/:slug/logins?from=&to=&success=&limit=` | Query `login_events` tenant via D1 API |
| GET | `/owner/logins/summary?days=7` | Fan-out ke semua tenant: total login, gagal, user unik, per hari |
| POST | `/owner/tenants/:slug/suspend` `{ reason }` | Tulis `system_settings` tenant via D1 API → update `tenants` → audit log |
| POST | `/owner/tenants/:slug/resume` | Kebalikan suspend + audit log |
| GET | `/owner/audit` | Riwayat aksi owner |
| GET | `/owner/tenants/:slug/subscription` | Status, `period_end`, riwayat `payments` |
| POST | `/owner/tenants/:slug/payments` `{ amount, plan, periodEnd, method, reference }` | Catat pembayaran manual → push `plan` + `period_end` ke tenant D1 → audit |
| PATCH | `/owner/tenants/:slug/subscription` `{ periodEnd?, graceDays? }` | Koreksi tanggal / perpanjang trial tanpa pembayaran → audit |

Urutan suspend: **tulis tenant D1 dulu**, baru `CONTROL_DB`. Kalau langkah kedua gagal, cron berikutnya bisa rekonsiliasi dari field `status` di `/api/health`. Kalau dibalik, panel bisa bilang "suspended" padahal tenant masih jalan.

### Halaman UI
1. **Overview** — kartu per tenant: status (active/suspended), uptime 30 hari, latency rata-rata, insiden terbuka, login 24 jam terakhir.
2. **Detail tenant** — grafik uptime harian, daftar insiden, tabel login (filter sukses/gagal, email, rentang tanggal), tombol Suspend/Resume dengan modal konfirmasi + isian alasan wajib.
3. **Login lintas tenant** — tabel gabungan + highlight percobaan gagal beruntun (indikasi brute force).
4. **Audit log.**

### Keamanan
- Cloudflare Access policy di domain owner panel: hanya email owner.
- Worker tetap verifikasi header JWT `Cf-Access-Jwt-Assertion` (jangan cuma percaya header email) — supaya kalau Access salah konfigurasi, endpoint gak terbuka.
- `CF_API_TOKEN`: permission **D1:Edit saja**, scope account ini. Simpan via `wrangler secret put`. Token ini bisa baca/tulis semua DB tenant → jangan pernah taruh di app tenant atau frontend.

---

## 5. Integrasi Provisioning

- `scripts/provision-company.sh` tambah langkah: insert row ke `tenants` di `CONTROL_DB` (`wrangler d1 execute owner-control-db --remote ...` — butuh approval sesuai aturan CLAUDE.md).
- `companies/registry.json` bisa tetap dipakai script deploy; `tenants` jadi sumber kebenaran untuk owner panel. Kalau mau satu sumber saja, nanti script deploy baca dari `CONTROL_DB`.

---

## 6. Urutan Implementasi

1. Migrasi tenant (`login_events`, `last_login_at`, `system_settings`) + logging di login + `/api/health` + `/api/subscription` + middleware status (enforcement di belakang `period_end` yang di-set aman dulu). Bisa di-test langsung di 1 tenant.
2. Buat `owner-control-db` + Worker `owner-panel` (API read-only: tenants, logins, uptime) + cron probe.
3. Subscription: tabel `subscriptions`/`payments`, catat pembayaran, suspend/resume manual, audit log, banner + halaman blokir di frontend tenant.
4. Cloudflare Access + rollup/retensi.

Langkah 1 menyentuh migrasi remote D1 → **butuh approval eksplisit** sebelum `db:migrate`.

## 7. Di Luar Scope (sengaja)

- Matikan D1 secara fisik / stop billing — gak didukung Cloudflare.
- Force logout user aktif saat suspend — gak perlu, middleware sudah tolak semua request termasuk yang bawa JWT valid.
- Alerting (email/Telegram saat insiden) — gampang ditambah di cron nanti, belum diminta.

---

## 8. Subscription & Terminate

Keputusan (dikonfirmasi user 2026-10-08):
- Unit langganan: **per company/tenant**
- "Terminate" = **blokir akses, data tetap**. Tidak ada penghapusan D1 otomatis. Bayar → langsung aktif lagi.
- Pembayaran: **manual**, dicatat owner di owner console (transfer bank). Belum ada payment gateway.
- Alur: **trial → aktif → grace (read-only) → suspended**

### Siklus status

```
 trial 14 hari            bayar (owner catat)
 ───────────────┐      ┌───────────────────────────┐
                ▼      │                           │
             [active] ─┴─ period_end lewat ─▶ [read_only] ── grace_days lewat ─▶ [suspended]
                ▲                                  │                                  │
                └──────── bayar ───────────────────┴──────────── bayar ───────────────┘

 H-7 sebelum period_end: banner peringatan (status masih active)
 manual_override = 'suspended' → suspended kapan pun, sampai owner resume
```

### Aturan hitung status (satu fungsi, dipakai middleware & `/api/subscription`)

```ts
// src/server/modules/subscription/subscription.status.ts
type Status = 'active' | 'read_only' | 'suspended';

function computeStatus(s: { periodEnd: number; graceDays: number; manualOverride: string }, now: number): Status {
  if (s.manualOverride === 'suspended') return 'suspended';
  if (now < s.periodEnd) return 'active';
  if (now < s.periodEnd + s.graceDays * 86400) return 'read_only';
  return 'suspended';
}
```

Kenapa dihitung di tenant, bukan ditulis cron owner panel: kalau cron/owner panel mati, blokir tetap jalan tepat waktu, dan bayar → aktif tanpa nunggu cron. Owner panel cuma sumber tanggal, bukan sumber status.

### Tabel tambahan di CONTROL_DB

```sql
-- Satu baris per tenant. Cermin dari system_settings tenant (sumber kebenaran untuk owner).
CREATE TABLE subscriptions (
  tenant_slug   TEXT PRIMARY KEY REFERENCES tenants(slug),
  plan          TEXT NOT NULL,           -- 'trial' | nama paket
  period_end    INTEGER NOT NULL,        -- unix seconds
  grace_days    INTEGER NOT NULL DEFAULT 7,
  synced_at     INTEGER,                 -- terakhir berhasil push ke tenant D1
  updated_at    INTEGER NOT NULL
);

-- Riwayat pembayaran manual. Append-only.
CREATE TABLE payments (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  tenant_slug   TEXT NOT NULL REFERENCES tenants(slug),
  plan          TEXT NOT NULL,
  amount        INTEGER NOT NULL,        -- rupiah, tanpa desimal
  period_start  INTEGER NOT NULL,
  period_end    INTEGER NOT NULL,
  method        TEXT NOT NULL,           -- 'transfer' | 'cash' | ...
  reference     TEXT,                    -- no. bukti transfer
  recorded_by   TEXT NOT NULL,           -- email owner (Cloudflare Access)
  created_at    INTEGER NOT NULL
);
CREATE INDEX payments_tenant_idx ON payments(tenant_slug, created_at);
```

### Alur catat pembayaran (owner console)

1. Validasi: `periodEnd` > sekarang, `amount` > 0.
2. Push `plan` + `period_end` ke `system_settings` tenant via D1 REST API (satu query `INSERT ... ON CONFLICT(key) DO UPDATE`).
3. Kalau sukses → insert `payments`, update `subscriptions` (`synced_at = now`), `owner_audit_log` (`subscription.payment`).
4. Kalau push gagal → **jangan** catat pembayaran, balas error. Owner coba lagi. (Urutan sama dengan suspend: tenant dulu, control DB belakangan.)
5. Perpanjangan dihitung dari `max(period_end lama, sekarang)`. Bayar sebelum habis gak bikin hari hilang, bayar setelah suspended mulai dari hari bayar.

Efek ke tenant paling lama 30 detik (TTL cache middleware).

### Yang tetap boleh saat diblokir

| Endpoint | read_only | suspended |
|---|---|---|
| `GET /api/health`, `GET /api/subscription` | ✅ | ✅ |
| `/api/auth/*` (login, logout, me) | ✅ | ❌ (login ditolak + pesan langganan berakhir) |
| GET lain (lihat data, export) | ✅ | ❌ |
| POST/PUT/DELETE | ❌ | ❌ |

Login gagal karena suspended dicatat di `login_events` dengan `failure_reason = 'suspended'`.

### UI owner console

- Overview: kolom plan, status, sisa hari. Highlight tenant yang ≤7 hari / read_only / suspended.
- Detail tenant: tombol **Catat Pembayaran** (form: paket, nominal, periode berakhir, metode, no. referensi), **Perpanjang Trial**, **Suspend/Resume Manual**, tabel riwayat pembayaran.

### Rollout aman (tenant yang sudah ada)

1. Deploy migrasi + middleware, tapi set `period_end` tenant lama jauh ke depan (misal akhir tahun) dari owner panel **sebelum** enforcement berlaku.
2. Cek `GET /api/subscription` tiap tenant → harus `active`.
3. Baru informasikan tanggal tagihan ke tiap company.

### Di luar scope (sengaja)

- Payment gateway / invoice otomatis — nanti, kalau company makin banyak.
- Hapus data setelah N hari suspended — tidak, sesuai keputusan "data tetap".
- Batas fitur per paket (jumlah karyawan, dll) — belum diminta.
- Notifikasi email ke tenant sebelum jatuh tempo — banner dulu, email nanti.

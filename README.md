# NeoHRIS - Human Resources Information System

NeoHRIS adalah aplikasi Human Resources Management System yang dibangun dengan teknologi modern dan dioptimalkan untuk deployment ke Cloudflare Workers.

## 🚀 Tech Stack

### Backend
- **Runtime**: Bun
- **Framework**: Elysia.js (Fast & type-safe)
- **ORM**: Drizzle ORM
- **Database**: Cloudflare D1 (MySQL-compatible)
- **Auth**: JWT dengan bcrypt

### Frontend
- **Framework**: Svelte 5
- **Build Tool**: Vite
- **Styling**: TailwindCSS
- **Charts**: Chart.js
- **Icons**: Lucide Icons

### DevOps & Deployment
- **Platform**: Cloudflare Workers
- **File Storage**: Cloudflare R2
- **CLI**: Wrangler
- **Task Runner**: Makefile

## 📁 Project Structure

```
neohris/
├── src/
│   ├── server/                 # Backend API
│   │   ├── db/                # Database schemas & migrations
│   │   ├── modules/           # Feature modules
│   │   ├── middleware/        # Auth, CORS, rate limiting
│   │   └── utils/             # Helper functions
│   ├── client/                # Frontend Svelte app
│   │   ├── src/
│   │   │   ├── lib/           # Components & utilities
│   │   │   └── routes/        # Page routes
│   │   └── vite.config.ts
│   └── shared/                # Shared types & utils
├── tests/                     # Test files
├── scripts/                   # Utility scripts
└── public/                    # Static assets
```

## ✨ Features

### SuperAdmin Features
- ✅ Manajemen cabang perusahaan
- ✅ Approval cuti dengan validasi kompleks
- ✅ Dashboard analytics dengan Chart.js
- ✅ Manajemen admin per cabang
- ✅ Batch upload data via CSV
- ✅ Export data ke PDF & Excel

### Admin Cabang Features
- ✅ Dashboard cabang dengan statistik
- ✅ Pengajuan cuti (single & batch)
- ✅ Tracking status cuti
- ✅ Manajemen karyawan cabang
- ✅ Konfirmasi modal untuk semua aksi

### Security Features
- ✅ JWT authentication dengan HttpOnly cookies
- ✅ Role-based access control
- ✅ Password hashing dengan bcrypt
- ✅ Rate limiting
- ✅ Input validation dengan Zod
- ✅ CSRF protection

## 🚀 Getting Started

### Prerequisites
- [Bun](https://bun.sh/) (v1.1.21 or higher)
- [Cloudflare Account](https://dash.cloudflare.com/)
- [Cloudflare Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/install-and-update/)

### Installation

1. **Clone repository**
   ```bash
   git clone <repository-url>
    cd neohris
   ```

2. **Install dependencies**
   ```bash
   make install
   ```

3. **Setup environment**
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

4. **Setup Cloudflare**
   - Login to Cloudflare dashboard
    - Create D1 database: `neohris-db`
    - Create R2 bucket: `neohris-files`
   - Update `wrangler.toml` with your IDs

### Development

```bash
# Start development server
make dev

# Run backend only (port 3000)
bun run dev

# Run frontend only (port 5173)
cd src/client && bun run dev
```

### Database

```bash
# Generate migrations from schema
make db-generate

# Apply migrations
make db-migrate

# Seed database with initial data
make db-seed

# Open Drizzle Studio
make db-studio
```

### Testing

```bash
# Run all tests
make test

# Run unit tests only
make test-unit

# Run integration tests
make test-integration

# Run E2E tests
make test-e2e
```

### Deployment

Target deploy didefinisikan di [`deploy/targets.json`](deploy/targets.json). Nambah target = edit JSON itu, bukan edit script.

| Target | Tipe | URL |
|---|---|---|
| `skage-hris` *(default)* | Pages | https://skage-hris.pages.dev |
| `neohris` | Pages | https://neohris.pages.dev |
| `worker` | Workers | worker `neohris` (`wrangler.toml`) |

```bash
# Build saja, tanpa deploy
make build

# Lihat daftar target
make deploy-targets

# Deploy ke target default (skage-hris)
make deploy

# Deploy ke target tertentu
make deploy TARGET=neohris
make deploy TARGET=worker

# Build sekali, deploy ke SEMUA target (minta konfirmasi)
make deploy-all

# Migrasi remote DB + deploy (butuh approval)
make deploy-full
```

Langsung lewat script kalau butuh opsi lebih:

```bash
./scripts/deploy.sh --list                        # daftar target
./scripts/deploy.sh --target neohris              # setara make deploy TARGET=neohris
./scripts/deploy.sh --target worker --skip-build  # pakai dist/ yang sudah ada
./scripts/deploy.sh --help
```

`scripts/deploy.sh` build client + server, lalu deploy sesuai tipe target: `wrangler pages deploy dist --project-name=<project>` untuk `pages`, `wrangler deploy --config <config>` untuk `worker`. Kredensial Cloudflare dibaca dari `.env` bila ada, atau dari env CI.

**Verifikasi setelah deploy:**

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://<domain>/            # 200
curl -s -o /dev/null -w "%{http_code}\n" https://<domain>/api/health   # 401
```

`/api/*` memang balas **401** — auth & rate-limit middleware kepasang ke semua route `/api/*`. 401 berarti Functions bundle hidup; yang bermasalah justru 404 atau 500.

Dua warning wrangler saat deploy Pages (`pages_build_output_dir` hilang, dan `uncommitted changes`) itu normal dan bisa diabaikan — penjelasannya di [CLAUDE.md](CLAUDE.md#deployment).

### Deployment via GitHub Actions

Workflow: [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). Trigger default **manual** — Actions → *Deploy* → *Run workflow* → pilih target (`skage-hris` / `neohris` / `worker` / `all`).

- Auto-deploy tiap push ke `main`: hapus komentar blok `push:` di workflow
- Repo secrets yang diperlukan: `CLOUDFLARE_API_TOKEN` (permission *Cloudflare Pages:Edit* + *Workers Scripts:Edit*) dan `CLOUDFLARE_ACCOUNT_ID`
- Repo ini private → tiap run memotong jatah GitHub Actions (Free: 2.000 menit/bulan). Satu deploy ≈ 2–3 menit di `ubuntu-latest`

Kedua Pages project berstatus **Direct Upload**, dan Cloudflare tidak bisa mengubahnya menjadi Git-connected. Workflow di atas mempertahankan direct upload tapi dijalankan dari CI; integrasi Git native Cloudflare mengharuskan pembuatan Pages project baru.

## 📋 Makefile Commands

```bash
make install          # Install all dependencies
make dev             # Start development server
make build           # Build for production
make test           # Run all tests
make lint           # Run linter
make format         # Format code
make clean          # Clean build artifacts
make db-migrate     # Run database migrations
make deploy-targets # List deploy targets
make deploy         # Deploy to default target (skage-hris)
make deploy TARGET=neohris   # Deploy to a specific target
make deploy-all     # Build once, deploy to all targets
```

## 🔧 Configuration

### Environment Variables

Copy `.env.example` to `.env` and configure:

```env
# Database
DATABASE_URL=""
DATABASE_TOKEN=""

# JWT Authentication
JWT_SECRET="your-super-secret-jwt-key"
JWT_EXPIRES_IN="7d"

# Cloudflare
CLOUDFLARE_ACCOUNT_ID=""
CLOUDFLARE_API_TOKEN=""

# Application
APP_URL="http://localhost:3000"
NODE_ENV="development"
```

### Cloudflare D1 Database

1. Create database:
   ```bash
   wrangler d1 create neohris-db
   ```

2. Update `wrangler.toml` with database ID

3. Apply migrations:
   ```bash
   wrangler d1 migrations apply neohris-db
   ```

## 🧪 Testing Strategy

- **Unit Tests**: Utility functions, validators, helpers
- **Integration Tests**: API endpoints, database operations
- **E2E Tests**: Critical user flows (login, leave submission, approval)
- **Minimum Coverage**: 80% code coverage

## 📊 Database Schema

5 main tables:
- `users` - System users (SuperAdmin & Admin)
- `branches` - Company branches/outlets
- `employees` - Employee master data
- `leave_requests` - Leave/cuti requests
- `leave_history` - Leave status audit trail

## 🔐 Security Best Practices

1. **Password Security**: bcrypt with 10 salt rounds
2. **JWT Tokens**: HttpOnly cookies, 7-day expiration
3. **Input Validation**: Zod schemas for all endpoints
4. **SQL Injection**: Drizzle ORM parameterized queries
5. **Rate Limiting**: 100 requests per 15 minutes
6. **CSRF Protection**: SameSite strict cookies
7. **Security Headers**: CSP, X-Frame-Options, etc.

## 🤝 Contributing

1. Fork the repository
2. Create feature branch: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'Add amazing feature'`
4. Push to branch: `git push origin feature/amazing-feature`
5. Open Pull Request

### Code Standards
- Max 100 lines per function
- TypeScript strict mode
- ESLint + Prettier
- Conventional commits
- Comprehensive testing

## 📄 License

MIT License - see [LICENSE](LICENSE) file for details

## 📞 Support

For issues, questions, or feature requests:
- Create GitHub issue
- Check documentation in `/docs` folder
- Review API specification in `API_SPECIFICATION.md`

---

**NeoHRIS** - Modern HR Management System 🚀

Built with ❤️ using Bun, Elysia, Svelte, and Cloudflare
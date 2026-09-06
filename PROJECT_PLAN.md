# NeoHRIS - Project Plan

## 📋 Project Overview

**NeoHRIS** adalah aplikasi Human Resources Information System yang dibangun dengan arsitektur monorepo modern, dirancang untuk deployment ke Cloudflare Workers dengan database MySQL dari Cloudflare D1.

## 🎯 Objectives

1. Manajemen data karyawan dan cabang perusahaan
2. Sistem pengajuan dan approval cuti dengan workflow yang jelas
3. Dashboard analytics untuk monitoring SDM
4. Multi-level access control (SuperAdmin & Admin Cabang)
5. Cost-effective deployment dengan Cloudflare free tier

## 🛠️ Tech Stack

### Backend
- **Runtime**: Bun (JavaScript runtime & package manager)
- **Framework**: Elysia.js (Fast & type-safe web framework)
- **ORM**: Drizzle ORM (Type-safe SQL ORM)
- **Database**: Cloudflare D1 (MySQL-compatible)
- **Auth**: JWT-based authentication

### Frontend
- **Framework**: Svelte 5 + Vite
- **Styling**: TailwindCSS
- **Charts**: Chart.js
- **State Management**: Svelte stores

### DevOps & Deployment
- **Platform**: Cloudflare Workers
- **Build Tool**: Vite
- **Task Runner**: Makefile
- **Testing**: Vitest + Testing Library

## 📁 Project Structure

```
neohris/
├── src/
│   ├── server/                 # Backend (Elysia.js)
│   │   ├── db/                # Database
│   │   │   ├── schema/        # Drizzle schemas
│   │   │   ├── migrations/    # DB migrations
│   │   │   └── connection.ts  # DB connection
│   │   ├── modules/           # Feature modules
│   │   │   ├── auth/
│   │   │   ├── branches/
│   │   │   ├── employees/
│   │   │   ├── leave/
│   │   │   ├── dashboard/
│   │   │   └── users/
│   │   ├── middleware/        # Auth, CORS, etc
│   │   ├── utils/             # Helpers
│   │   └── index.ts           # Entry point
│   ├── client/                # Frontend (Svelte)
│   │   ├── src/
│   │   │   ├── lib/           # Components & utils
│   │   │   │   ├── components/
│   │   │   │   │   ├── ui/    # Reusable UI components
│   │   │   │   │   ├── forms/
│   │   │   │   │   ├── tables/
│   │   │   │   │   └── charts/
│   │   │   │   ├── stores/    # State management
│   │   │   │   ├── services/  # API calls
│   │   │   │   └── utils/     # Helpers
│   │   │   ├── routes/        # SvelteKit routes
│   │   │   │   ├── (auth)/
│   │   │   │   ├── (superadmin)/
│   │   │   │   └── (admin)/
│   │   │   └── app.html
│   │   └── vite.config.ts
│   └── shared/                # Shared types & utils
│       ├── types/
│       ├── constants/
│       └── validators/
├── tests/                     # Test files
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── scripts/                   # Utility scripts
│   ├── seed.ts               # Database seeding
│   └── csv-import.ts         # CSV batch upload
├── public/                    # Static assets
├── Makefile                   # Build & deployment tasks
├── wrangler.toml             # Cloudflare config
├── drizzle.config.ts         # Drizzle ORM config
├── tsconfig.json
├── package.json
└── .env.example
```

## 📊 Database Schema

### Tables

#### 1. **users**
- id (UUID, PK)
- email (unique)
- password_hash
- role (superadmin | admin)
- branch_id (FK, nullable for superadmin)
- is_active
- created_at
- updated_at

#### 2. **branches**
- id (UUID, PK)
- name
- code (unique)
- address
- phone
- is_active
- created_at
- updated_at
- created_by (FK to users)

#### 3. **employees**
- id (UUID, PK)
- branch_id (FK)
- employee_code (unique)
- full_name
- email
- phone
- gender (male | female)
- position
- employment_status (permanent | contract | internship)
- join_date
- leave_quota (default 12)
- leave_used (default 0)
- is_active
- created_at
- updated_at

#### 4. **leave_requests**
- id (UUID, PK)
- employee_id (FK)
- branch_id (FK)
- start_date
- end_date
- total_days
- reason
- status (pending | approved | rejected)
- submitted_at
- reviewed_at
- reviewed_by (FK to users, nullable)
- rejection_reason (nullable)
- created_at
- updated_at

#### 5. **leave_history**
- id (UUID, PK)
- leave_request_id (FK)
- status (submitted | approved | rejected | cancelled | edited)
- changed_by (FK to users)
- notes
- created_at

## 🎨 Features Specification

### A. Authentication & Authorization

#### Login System
- Email & password authentication
- JWT token generation
- Role-based access control (RBAC)
- Session management

### B. SuperAdmin Features

#### 1. Branch Management
- CRUD operations for branches
- Branch activation/deactivation
- Assign admin to branch

#### 2. Leave Approval System
- View all leave requests across branches
- Pagination (20 items per page)
- Filters:
  - Date range
  - Status (pending, approved, rejected)
  - Branch name
- Approve/Reject with reason
- Validations:
  - No backdate leave requests
  - Check quota availability
  - Check for pending requests

#### 3. Dashboard Analytics
- **Daily Leave Summary**: Today's leaves by status
- **Total Employees**: All branches aggregated
- **Gender Distribution**: Pie chart
- **Employees per Branch**: Horizontal bar chart (sorted desc)
- Filters:
  - Active/Inactive employees
  - Employment status

#### 4. Admin Management
- Create/Update admin accounts per branch
- Reset password
- Deactivate accounts

#### 5. Batch Upload
- CSV import for:
  - Branches
  - Employees
- Validation & error reporting
- Preview before commit

#### 6. Export Features
- Export leave data to PDF
- Export leave data to Excel
- Date range selection
- Include filters

### C. Admin Cabang Features

#### 1. Dashboard
- **Recent Leaves**: Last 7 days per employee
- **Employee List**: Name, position (sorted by highest position)
- **Leave Summary per Employee**:
  - Name
  - Total quota
  - Used leaves
  - Remaining quota
  - Approved count
  - Rejected count
  - Pending count

#### 2. Leave Submission
- Single form submission
- Batch form submission
- Date picker (disable past dates)
- Auto-calculate total days
- Real-time quota validation

#### 3. Leave Status Tracking
- Timeline view of leave requests
- Status tracking (submitted → reviewed)
- Edit capability for rejected requests
- Cancel pending requests

#### 4. Confirmation Modals
- Confirm before submit
- Confirm before delete
- Confirm before edit
- Success/Error notifications

## 🔐 Security Features

1. **Password Hashing**: bcrypt with salt
2. **JWT Authentication**: HttpOnly cookies
3. **CSRF Protection**: Token validation
4. **Input Validation**: Zod schemas
5. **SQL Injection Prevention**: Drizzle ORM parameterized queries
6. **Rate Limiting**: Cloudflare rate limiter
7. **Environment Variables**: Sensitive data in .env

## 🎯 Code Standards

### General Rules
- Max 100 lines per function
- Maximum code reusability
- TypeScript strict mode
- ESLint + Prettier
- Conventional commits

### Svelte Components Architecture
- Atomic Design Pattern:
  - **Atoms**: Button, Input, Label, Badge
  - **Molecules**: FormField, SearchBar, Pagination
  - **Organisms**: DataTable, LeaveForm, DashboardCard
  - **Templates**: Page layouts
  - **Pages**: Route components

### Testing Requirements
- Unit tests for all utilities
- Component tests for Svelte components
- Integration tests for API endpoints
- E2E tests for critical user flows
- Minimum 80% code coverage

## 📦 Deployment Strategy

### Makefile Commands

```makefile
# Development
dev:                    # Start dev server
install:               # Install dependencies
migrate:               # Run DB migrations
seed:                  # Seed database
test:                  # Run all tests

# Production
build:                 # Build for production
deploy:                # Deploy to Cloudflare Workers
deploy-db:             # Deploy database migrations
deploy-full:           # Build + Deploy + Migrate

# Utilities
lint:                  # Run linter
format:                # Format code
clean:                 # Clean build artifacts
```

### Environment Variables

```env
# Database
DATABASE_URL=
DATABASE_TOKEN=

# Auth
JWT_SECRET=
JWT_EXPIRES_IN=7d

# Cloudflare
ACCOUNT_ID=
API_TOKEN=

# App
NODE_ENV=production
APP_URL=
```

## 🧪 Testing Strategy

### Unit Tests
- Utility functions
- Validation schemas
- Helper functions
- State management

### Integration Tests
- API endpoints
- Database operations
- Authentication flow
- File upload/export

### E2E Tests
- Login flow
- Leave submission flow
- Approval flow
- Dashboard interactions

### Test Files Structure
```
tests/
├── unit/
│   ├── utils/
│   ├── validators/
│   └── helpers/
├── integration/
│   ├── api/
│   │   ├── auth.test.ts
│   │   ├── branches.test.ts
│   │   ├── employees.test.ts
│   │   └── leave.test.ts
│   └── db/
└── e2e/
    ├── superadmin.test.ts
    └── admin.test.ts
```

## 📅 Development Phases

### Phase 1: Foundation (Week 1-2)
- [ ] Project setup & structure
- [ ] Database schema design
- [ ] Authentication system
- [ ] Basic UI components
- [ ] Development environment

### Phase 2: Core Features (Week 3-4)
- [ ] Branch management
- [ ] Employee management
- [ ] User management
- [ ] Leave submission system
- [ ] Basic dashboard

### Phase 3: Advanced Features (Week 5-6)
- [ ] Leave approval workflow
- [ ] Advanced filtering & search
- [ ] Dashboard analytics with charts
- [ ] Batch upload (CSV)
- [ ] Export features (PDF/Excel)

### Phase 4: Testing & Polish (Week 7-8)
- [ ] Unit tests
- [ ] Integration tests
- [ ] E2E tests
- [ ] Performance optimization
- [ ] UI/UX refinements

### Phase 5: Deployment (Week 9)
- [ ] Cloudflare Workers setup
- [ ] D1 database migration
- [ ] Production deployment
- [ ] Monitoring & logging
- [ ] Documentation

## 🚀 Key Implementation Details

### 1. Monorepo Without API Separation
- Server and client in same codebase
- Elysia.js serves both API and static files
- Build Svelte app, serve from `/dist`
- Type safety across stack with shared types

### 2. Cloudflare Workers Considerations
- Use Cloudflare D1 for database
- Leverage Workers KV for session storage
- Use Cloudflare R2 for file uploads (CSV, exports)
- Implement edge caching where applicable

### 3. Leave Quota Validation
```typescript
// Validation rules:
1. remaining_quota = leave_quota - leave_used
2. No submission if remaining_quota < requested_days
3. No submission if pending request exists
4. No backdate: start_date >= today
```

### 4. CSV Import Strategy
- Parse CSV using Papa Parse
- Validate each row against schema
- Show preview with errors
- Batch insert on confirmation
- Return detailed error report

### 5. PDF/Excel Export
- Use `jsPDF` for PDF generation
- Use `xlsx` for Excel generation
- Include filters in export
- Add company header/footer
- Pagination for large datasets

## 🎨 UI/UX Considerations

### Design System
- Color palette: Primary, Secondary, Success, Warning, Danger
- Typography: Clear hierarchy
- Spacing: 4px base unit
- Icons: Lucide icons or similar
- Responsive: Mobile-first approach

### User Flows
1. **Login** → Dashboard → Features
2. **Leave Request** → Form → Confirmation → Success/Error
3. **Leave Approval** → List → Detail → Action → Confirmation
4. **CSV Upload** → Select File → Preview → Confirm → Success/Error

## 📝 Documentation Requirements

1. **README.md**: Project overview & setup
2. **API_DOCS.md**: API endpoints documentation
3. **DEPLOYMENT.md**: Deployment guide
4. **CONTRIBUTING.md**: Development guidelines
5. **CHANGELOG.md**: Version history
6. **Inline comments**: Complex logic only

## 🔄 Git Workflow

1. **Branches**:
   - `main`: Production
   - `develop`: Development
   - `feature/*`: New features
   - `bugfix/*`: Bug fixes
   - `hotfix/*`: Production fixes

2. **Commit Convention**:
   - `feat:` New feature
   - `fix:` Bug fix
   - `docs:` Documentation
   - `style:` Formatting
   - `refactor:` Code restructuring
   - `test:` Tests
   - `chore:` Maintenance

## 🎯 Success Metrics

1. **Performance**:
   - Page load < 2s
   - API response < 500ms
   - Lighthouse score > 90

2. **Code Quality**:
   - Test coverage > 80%
   - Zero linting errors
   - TypeScript strict mode

3. **User Experience**:
   - Intuitive navigation
   - Clear error messages
   - Responsive on all devices

---

## 📞 Next Steps

1. Review and approve this plan
2. Setup development environment
3. Initialize project structure
4. Begin Phase 1 implementation

**Ready to start building NeoHRIS!** 🚀

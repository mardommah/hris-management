# NeoHRIS - API Specification

## Base URL

```
Development: http://localhost:3000
Production: https://neohris.your-domain.workers.dev
```

## Tech Stack

- **Runtime:** Bun v1.1.21+
- **Backend:** Hono (Cloudflare Workers)
- **Frontend:** SvelteKit (Svelte 5, runes mode)
- **Database:** Cloudflare D1 (SQLite) via Drizzle ORM
- **Storage:** Cloudflare R2
- **Auth:** JWT (cookie-based) + bcryptjs

## Authentication

All protected endpoints require JWT token in cookie:
```
Cookie: auth_token=<jwt_token>
```

JWT payload contains: `{ sub, email, role, branchId }`

## Role-Based Access

### SuperAdmin Access
- All endpoints
- Cross-branch operations
- User/admin management
- CSV import (employees)
- Employee create/delete

### Admin Access
- Own branch data only
- Employee view (own branch)
- Leave submission/approve/reject (own branch)
- Dashboard (own branch)
- **Cannot:** create employees, import CSV, manage admins

---

## API Endpoints

### 1. Authentication

#### POST /api/auth/login
Login user and get JWT token

**Request:**
```json
{
  "email": "admin@example.com",
  "password": "password123"
}
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "email": "admin@example.com",
      "role": "admin",
      "branchId": "uuid"
    },
    "token": "jwt_token"
  }
}
```

**Errors:**
- `400`: Invalid credentials
- `401`: Account inactive

---

#### POST /api/auth/logout
Logout current user (clears cookie)

**Response (200):**
```json
{
  "success": true,
  "message": "Logged out successfully"
}
```

---

#### GET /api/auth/me
Get current user info from JWT

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "email": "admin@example.com",
    "role": "admin",
    "branchId": "uuid",
    "isActive": true
  }
}
```

---

### 2. Branches (SuperAdmin Only)

#### GET /api/branches
Get all branches with pagination

**Query Parameters:**
- `page` (number, default: 1)
- `limit` (number, default: 20)
- `search` (string, optional)
- `isActive` (boolean, optional)

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "name": "Jakarta Branch",
      "code": "JKT001",
      "address": "Jl. Sudirman No. 1",
      "phone": "021-12345678",
      "isActive": true,
      "employeeCount": 45,
      "createdBy": "uuid",
      "createdAt": "2024-01-01T00:00:00Z",
      "updatedAt": "2024-01-01T00:00:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 100,
    "totalPages": 5,
    "hasNext": true,
    "hasPrev": false
  }
}
```

---

#### GET /api/branches/:id
Get branch by ID

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "name": "Jakarta Branch",
    "code": "JKT001",
    "address": "Jl. Sudirman No. 1",
    "phone": "021-12345678",
    "isActive": true,
    "createdBy": "uuid",
    "createdAt": "2024-01-01T00:00:00Z",
    "updatedAt": "2024-01-01T00:00:00Z"
  }
}
```

---

#### POST /api/branches
Create new branch

**Request:**
```json
{
  "name": "Surabaya Branch",
  "code": "SBY001",
  "address": "Jl. Pemuda No. 10",
  "phone": "031-12345678"
}
```

**Response (201):**
```json
{
  "success": true,
  "message": "Branch created successfully",
  "data": {
    "id": "uuid",
    "name": "Surabaya Branch",
    "code": "SBY001"
  }
}
```

**Errors:**
- `400`: Validation error / input length exceeded
- `409`: Branch code already exists

---

#### PUT /api/branches/:id
Update branch

**Request:**
```json
{
  "name": "Surabaya Branch Updated",
  "address": "Jl. Pemuda No. 15",
  "phone": "031-87654321",
  "isActive": true
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Branch updated successfully"
}
```

---

#### DELETE /api/branches/:id
Delete branch

**Response (200):**
```json
{
  "success": true,
  "message": "Branch deleted successfully"
}
```

**Errors:**
- `400`: Cannot delete branch with active employees

---

#### POST /api/branches/import
Import branches from CSV (SuperAdmin only)

**Request:**
```
Content-Type: multipart/form-data
file: branches.csv
```

**CSV Format:**
```csv
name,code,address,phone
"Jakarta Branch","JKT001","Jl. Sudirman No. 1","021-12345678"
```

**Response (200):**
```json
{
  "success": true,
  "message": "Import selesai: 8 berhasil, 2 gagal",
  "data": {
    "imported": 8,
    "errors": [
      { "row": 3, "error": "Branch dengan kode JKT002 sudah ada" }
    ]
  }
}
```

---

### 3. Employees

#### GET /api/employees
Get employees with filters

**Query Parameters:**
- `page` (number, default: 1)
- `limit` (number, default: 20)
- `branchId` (uuid, optional - admin auto-filtered to own branch)
- `search` (string, optional - search by name, code, email/address)
- `gender` (male|female, optional)
- `employmentStatus` (pkwtt|pkwt|trainee|parttime, optional)
- `isActive` (boolean, optional)

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "branchId": "uuid",
      "employeeCode": "EMP001",
      "fullName": "John Doe",
      "email": "Jl. Sudirman No. 1",
      "phone": "08123456789",
      "gender": "male",
      "position": "Manager",
      "employmentStatus": "pkwtt",
      "joinDate": "2023-01-01T00:00:00Z",
      "leaveQuota": 12,
      "leaveUsed": 3,
      "isActive": true,
      "createdAt": "2024-01-01T00:00:00Z",
      "updatedAt": "2024-01-01T00:00:00Z",
      "branchName": "Jakarta Branch"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 150,
    "totalPages": 8,
    "hasNext": true,
    "hasPrev": false
  }
}
```

**Note:** Field `email` stores employee address (alamat). This is a legacy column name.

---

#### GET /api/employees/:id
Get employee details

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "branchId": "uuid",
    "employeeCode": "EMP001",
    "fullName": "John Doe",
    "email": "Jl. Sudirman No. 1",
    "phone": "08123456789",
    "gender": "male",
    "position": "Manager",
    "employmentStatus": "pkwtt",
    "joinDate": "2023-01-01T00:00:00Z",
    "leaveQuota": 12,
    "leaveUsed": 3,
    "isActive": true,
    "createdAt": "2024-01-01T00:00:00Z",
    "updatedAt": "2024-01-01T00:00:00Z",
    "branchName": "Jakarta Branch"
  }
}
```

---

#### POST /api/employees
Create new employee (**SuperAdmin only**)

**Request:**
```json
{
  "branchId": "uuid",
  "employeeCode": "EMP002",
  "fullName": "Jane Smith",
  "address": "Jl. Melati No. 5",
  "phone": "08198765432",
  "gender": "female",
  "position": "Staff",
  "employmentStatus": "pkwtt",
  "joinDate": "2024-01-01",
  "leaveQuota": 12
}
```

**Response (201):**
```json
{
  "success": true,
  "message": "Karyawan berhasil dibuat",
  "data": {
    "id": "uuid",
    "employeeCode": "EMP002",
    "fullName": "Jane Smith"
  }
}
```

**Errors:**
- `400`: Validation error / input length exceeded
- `403`: Non-superadmin attempted to create
- `409`: Employee code already exists

---

#### PUT /api/employees/:id
Update employee

**Request (SuperAdmin - all fields):**
```json
{
  "fullName": "Jane Smith Updated",
  "address": "Jl. Baru No. 10",
  "phone": "08111111111",
  "gender": "female",
  "position": "Senior Staff",
  "employmentStatus": "pkwt",
  "joinDate": "2024-06-01",
  "branchId": "uuid",
  "leaveQuota": 15,
  "isActive": true
}
```

**Request (Admin - limited fields):**
```json
{
  "fullName": "Jane Smith Updated",
  "phone": "08111111111",
  "position": "Senior Staff"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Karyawan berhasil diupdate"
}
```

**Errors:**
- `403`: Non-superadmin cannot update restricted fields

---

#### DELETE /api/employees/:id
Delete employee

**Response (200):**
```json
{
  "success": true,
  "message": "Karyawan berhasil dihapus"
}
```

---

#### POST /api/employees/import
Import employees from CSV (**SuperAdmin only**)

**Request:**
```
Content-Type: multipart/form-data
file: employees.csv
```

**CSV Format:**
```csv
employee_code,full_name,email,phone,gender,position,employment_status,join_date,branch_code
"EMP001","John Doe","Jl. Sudirman No. 1","08123456789","male","Manager","pkwtt","2023-01-01","JKT001"
```

**Response (200):**
```json
{
  "success": true,
  "message": "Import selesai: 8 berhasil, 2 gagal",
  "data": {
    "imported": 8,
    "errors": [
      { "row": 3, "error": "Branch dengan kode XYZ tidak ditemukan" },
      { "row": 5, "error": "Kode karyawan EMP001 sudah ada" }
    ]
  }
}
```

**Errors:**
- `403`: Non-superadmin attempted to import
- `400`: File not found / file > 5MB / invalid format

---

### 4. Leave Requests

#### GET /api/leaves
Get leave requests with filters

**Query Parameters:**
- `page` (number, default: 1)
- `limit` (number, default: 20)
- `search` (string, optional - search by employee name/code)
- `status` (pending|approved|rejected|cancelled, optional)
- `branchId` (uuid, optional - admin auto-filtered to own branch)
- `employeeId` (uuid, optional)
- `startDate` (date, optional - filter from this date)
- `endDate` (date, optional - filter to this date)
- `sortBy` (startDate|submittedAt, default: submittedAt)
- `sortOrder` (asc|desc, default: desc)

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "employeeId": "uuid",
      "branchId": "uuid",
      "startDate": "2024-01-15T00:00:00Z",
      "endDate": "2024-01-17T00:00:00Z",
      "totalDays": 3,
      "reason": "Family matters",
      "status": "pending",
      "submittedAt": "2024-01-10T10:00:00Z",
      "reviewedAt": null,
      "reviewedBy": null,
      "rejectionReason": null,
      "createdAt": "2024-01-10T10:00:00Z",
      "updatedAt": "2024-01-10T10:00:00Z",
      "employeeName": "John Doe",
      "employeePosition": "Manager",
      "branchName": "Jakarta Branch"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 50,
    "totalPages": 3,
    "hasNext": true,
    "hasPrev": false
  }
}
```

---

#### GET /api/leaves/:id
Get leave request details with history

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "employeeId": "uuid",
    "branchId": "uuid",
    "startDate": "2024-01-15T00:00:00Z",
    "endDate": "2024-01-17T00:00:00Z",
    "totalDays": 3,
    "reason": "Family matters",
    "status": "approved",
    "submittedAt": "2024-01-10T10:00:00Z",
    "reviewedAt": "2024-01-11T14:30:00Z",
    "reviewedBy": "uuid",
    "rejectionReason": null,
    "createdAt": "2024-01-10T10:00:00Z",
    "updatedAt": "2024-01-11T14:30:00Z",
    "employeeName": "John Doe",
    "employeePosition": "Manager",
    "branchName": "Jakarta Branch",
    "history": [
      {
        "id": "uuid",
        "status": "submitted",
        "notes": "Pengajuan cuti dibuat",
        "createdAt": "2024-01-10T10:00:00Z",
        "changedBy": "admin@example.com"
      },
      {
        "id": "uuid",
        "status": "approved",
        "notes": "Pengajuan cuti disetujui",
        "createdAt": "2024-01-11T14:30:00Z",
        "changedBy": "superadmin@example.com"
      }
    ]
  }
}
```

---

#### POST /api/leaves
Submit new leave request

**Request:**
```json
{
  "employeeId": "uuid",
  "startDate": "2024-01-20",
  "endDate": "2024-01-22",
  "reason": "Personal leave"
}
```

**Response (201):**
```json
{
  "success": true,
  "message": "Pengajuan cuti berhasil dibuat",
  "data": {
    "id": "uuid",
    "employeeId": "uuid",
    "branchId": "uuid",
    "startDate": "2024-01-20T00:00:00Z",
    "endDate": "2024-01-22T00:00:00Z",
    "totalDays": 3,
    "reason": "Personal leave",
    "status": "pending",
    "submittedAt": "2024-01-15T10:00:00Z",
    "createdAt": "2024-01-15T10:00:00Z",
    "updatedAt": "2024-01-15T10:00:00Z"
  }
}
```

**Errors:**
- `400`: Validation errors:
  - "Semua field wajib diisi"
  - "Tanggal mulai tidak boleh di masa lalu"
  - "Tanggal akhir tidak boleh sebelum tanggal mulai"
  - "Alasan cuti maksimal 1000 karakter"
- `404`: "Karyawan tidak ditemukan"
- `409`: 
  - "Tanggal cuti bertumpuk dengan cuti yang sudah disetujui"
  - "Karyawan masih memiliki pengajuan cuti yang pending"
- `422`: "Kuota cuti tidak mencukupi. Sisa kuota: X hari"

**Business Rules:**
- Employee can only have 1 pending leave at a time
- Leave dates cannot overlap with approved leaves
- Leave start date cannot be in the past
- Leave quota must be sufficient
- Admin can only create leaves for employees in their own branch

---

#### PUT /api/leaves/:id/approve
Approve leave request (SuperAdmin or Admin for own branch)

**Request:**
```json
{
  "notes": "Approved"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Pengajuan cuti disetujui"
}
```

**Errors:**
- `400`: "Hanya pengajuan cuti pending yang bisa disetujui"
- `403`: Admin cannot approve leaves outside own branch

---

#### PUT /api/leaves/:id/reject
Reject leave request (SuperAdmin or Admin for own branch)

**Request:**
```json
{
  "reason": "Insufficient documentation"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Pengajuan cuti ditolak"
}
```

**Errors:**
- `400`: "Alasan penolakan wajib diisi" / "Hanya pengajuan cuti pending yang bisa ditolak"
- `403`: Admin cannot reject leaves outside own branch

---

#### PUT /api/leaves/:id/cancel
Cancel leave request (pending only)

**Response (200):**
```json
{
  "success": true,
  "message": "Pengajuan cuti dibatalkan"
}
```

**Errors:**
- `400`: "Hanya pengajuan cuti pending yang bisa dibatalkan"

---

### 5. Admin Management (SuperAdmin Only)

All admin routes are protected by superadmin guard.

#### GET /api/admins
Get all admin users (admin + superadmin roles)

**Query Parameters:**
- `page` (number, default: 1)
- `limit` (number, default: 10)
- `search` (string, optional - search by email)
- `branchId` (uuid, optional)
- `isActive` (boolean, optional)

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "email": "admin.jkt@example.com",
      "role": "admin",
      "branchId": "uuid",
      "isActive": true,
      "createdAt": "2024-01-01T00:00:00Z",
      "updatedAt": "2024-01-01T00:00:00Z",
      "branchName": "Jakarta Branch"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 15,
    "totalPages": 2,
    "hasNext": true,
    "hasPrev": false
  }
}
```

---

#### GET /api/admins/:id
Get single admin

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "email": "admin.jkt@example.com",
    "role": "admin",
    "branchId": "uuid",
    "isActive": true,
    "createdAt": "2024-01-01T00:00:00Z",
    "updatedAt": "2024-01-01T00:00:00Z",
    "branchName": "Jakarta Branch"
  }
}
```

---

#### POST /api/admins
Create new admin user

**Request:**
```json
{
  "email": "admin.sby@example.com",
  "password": "SecurePass123!",
  "role": "admin",
  "branchId": "uuid"
}
```

**Response (201):**
```json
{
  "success": true,
  "message": "Admin berhasil dibuat",
  "data": {
    "id": "uuid",
    "email": "admin.sby@example.com",
    "role": "admin",
    "branchId": "uuid",
    "isActive": true,
    "createdAt": "2024-01-01T00:00:00Z",
    "updatedAt": "2024-01-01T00:00:00Z"
  }
}
```

**Errors:**
- `400`: Validation error (email format, password min 6 chars)
- `409`: Email already exists

---

#### PUT /api/admins/:id
Update admin user

**Request:**
```json
{
  "email": "admin.new@example.com",
  "role": "admin",
  "branchId": "uuid",
  "isActive": true,
  "password": "NewSecurePass123!"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Admin berhasil diupdate"
}
```

**Errors:**
- `400`: 
  - "Tidak dapat mengubah role sendiri" (self-demotion protection)
  - "Tidak dapat mengubah role superadmin terakhir" (last superadmin protection)
- `409`: Email already exists

---

#### DELETE /api/admins/:id
Delete admin user

**Response (200):**
```json
{
  "success": true,
  "message": "Admin berhasil dihapus"
}
```

**Errors:**
- `400`: 
  - "Tidak dapat menghapus akun sendiri"
  - "Tidak dapat menghapus superadmin terakhir"

---

### 6. Dashboard

#### GET /api/dashboard/superadmin
Get superadmin dashboard data (global)

**Query Parameters:**
- `startDate` (date, optional)
- `endDate` (date, optional)
- `isActive` (boolean, optional - filter employees)
- `employmentStatus` (string, optional)

**Response (200):**
```json
{
  "success": true,
  "data": {
    "dailyLeave": {
      "date": "2024-01-15",
      "pending": 5,
      "approved": 12,
      "rejected": 2,
      "total": 19
    },
    "totalEmployees": {
      "total": 450,
      "active": 420,
      "inactive": 30,
      "byGender": {
        "male": 250,
        "female": 200
      },
      "byEmploymentStatus": {
        "pkwtt": 300,
        "pkwt": 120,
        "trainee": 20,
        "parttime": 10
      }
    },
    "employeesByBranch": [
      {
        "branchId": "uuid",
        "branchName": "Jakarta Branch",
        "total": 150,
        "active": 145,
        "inactive": 5
      }
    ],
    "recentLeaveRequests": [
      {
        "id": "uuid",
        "employeeName": "John Doe",
        "branchName": "Jakarta Branch",
        "startDate": "2024-01-20T00:00:00Z",
        "totalDays": 3,
        "status": "pending",
        "submittedAt": "2024-01-15T10:00:00Z"
      }
    ]
  }
}
```

**Errors:**
- `403`: Non-superadmin access denied

---

#### GET /api/dashboard/admin
Get admin dashboard data (branch specific)

**Response (200):**
```json
{
  "success": true,
  "data": {
    "recentLeaves": [
      {
        "id": "uuid",
        "employeeId": "uuid",
        "employeeName": "John Doe",
        "position": "Manager",
        "startDate": "2024-01-15T00:00:00Z",
        "endDate": "2024-01-17T00:00:00Z",
        "totalDays": 3,
        "status": "approved",
        "submittedAt": "2024-01-10T10:00:00Z"
      }
    ],
    "employeesSummary": [
      {
        "employeeId": "uuid",
        "employeeName": "John Doe",
        "position": "Manager",
        "leaveQuota": 12,
        "leaveUsed": 3,
        "leaveRemaining": 9,
        "approved": 2,
        "rejected": 0,
        "pending": 1
      }
    ]
  }
}
```

**Errors:**
- `400`: "Branch tidak ditemukan" (admin has no branchId)

---

## Error Responses

### Standard Error Format

```json
{
  "success": false,
  "error": "Error message",
  "statusCode": 400
}
```

### Common Status Codes

- `200`: Success
- `201`: Created
- `400`: Bad Request (validation error)
- `401`: Unauthorized (not logged in / invalid token)
- `403`: Forbidden (insufficient permissions)
- `404`: Not Found
- `409`: Conflict (duplicate data)
- `422`: Unprocessable Entity (business logic error)
- `500`: Internal Server Error

---

## Pagination Standard

All paginated endpoints return:

```json
{
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 100,
    "totalPages": 5,
    "hasNext": true,
    "hasPrev": false
  }
}
```

---

## Validation Rules

### Email
- Valid email format
- Max 254 characters
- Unique in users table

### Password
- Minimum 6 characters
- Max 128 characters

### Employee Code (NIK)
- Max 50 characters
- Unique

### Employee Fields
- fullName: max 200 characters
- address: max 500 characters
- phone: max 20 characters
- position: max 100 characters

### Branch Fields
- name: max 200 characters
- code: max 50 characters (unique)
- address: max 500 characters
- phone: max 20 characters

### Leave
- reason: max 1000 characters
- start_date <= end_date
- start_date >= today (no backdate)
- Overlap check with approved leaves
- Pending check (1 pending per employee)
- Quota check

### Employment Status Values
- `pkwtt` (permanent)
- `pkwt` (contract)
- `trainee` (internship)
- `parttime` (part-time)

### Gender Values
- `male`
- `female`

### Leave Status Values
- `pending`
- `approved`
- `rejected`
- `cancelled`

---

## Database Migration

After deploying code changes, run migration to apply schema changes:

```bash
bun run db:migrate
```

This applies pending migrations from `src/server/db/migrations/`.

**Migration History:**
- `0000`: Initial schema (branches, employees, users, leave_requests, leave_history)
- `0001`: Fix branches_is_active_idx (UNIQUE -> regular)
- `0002`: Fix employee indexes (branch_id, is_active, branch_id+is_active UNIQUE -> regular)
- `0003`: Fix leave indexes - drop UNIQUE on leave_requests (8 indexes) and leave_history (2 indexes), recreate as regular indexes

---

**API Version:** 2.0.0
**Last Updated:** 2026-09-08
**Framework:** Hono (Cloudflare Workers)

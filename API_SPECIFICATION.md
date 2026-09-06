# NeoHRIS - API Specification

## 🌐 Base URL

```
Development: http://localhost:3000
Production: https://neohris.your-domain.workers.dev
```

## 🔐 Authentication

All protected endpoints require JWT token in cookie:
```
Cookie: auth_token=<jwt_token>
```

## 📋 API Endpoints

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
      "branch": {
        "id": "uuid",
        "name": "Jakarta Branch"
      }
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
Logout current user

**Response (200):**
```json
{
  "success": true,
  "message": "Logged out successfully"
}
```

---

#### GET /api/auth/me
Get current user info

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "email": "admin@example.com",
    "role": "admin",
    "branch": {
      "id": "uuid",
      "name": "Jakarta Branch"
    }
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
      "adminEmail": "admin.jkt@example.com",
      "createdAt": "2024-01-01T00:00:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 100,
    "totalPages": 5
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
- `400`: Validation error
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
  "message": "Branch updated successfully",
  "data": {
    "id": "uuid",
    "name": "Surabaya Branch Updated"
  }
}
```

---

#### DELETE /api/branches/:id
Soft delete branch (set inactive)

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

### 3. Employees

#### GET /api/employees
Get employees with filters

**Query Parameters:**
- `page` (number, default: 1)
- `limit` (number, default: 20)
- `branchId` (uuid, optional - required for admin, optional for superadmin)
- `search` (string, optional - search by name, email, code)
- `gender` (male|female, optional)
- `employmentStatus` (permanent|contract|internship, optional)
- `isActive` (boolean, optional)

**Response (200):**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "employeeCode": "EMP001",
      "fullName": "John Doe",
      "email": "john@example.com",
      "phone": "08123456789",
      "gender": "male",
      "position": "Manager",
      "employmentStatus": "permanent",
      "branch": {
        "id": "uuid",
        "name": "Jakarta Branch"
      },
      "joinDate": "2023-01-01",
      "leaveQuota": 12,
      "leaveUsed": 3,
      "leaveRemaining": 9,
      "isActive": true
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 150,
    "totalPages": 8
  }
}
```

---

#### GET /api/employees/:id
Get employee details

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "employeeCode": "EMP001",
    "fullName": "John Doe",
    "email": "john@example.com",
    "phone": "08123456789",
    "gender": "male",
    "position": "Manager",
    "employmentStatus": "permanent",
    "branch": {
      "id": "uuid",
      "name": "Jakarta Branch"
    },
    "joinDate": "2023-01-01",
    "leaveQuota": 12,
    "leaveUsed": 3,
    "leaveRemaining": 9,
    "isActive": true,
    "leaveHistory": [
      {
        "id": "uuid",
        "startDate": "2024-01-15",
        "endDate": "2024-01-17",
        "totalDays": 3,
        "status": "approved"
      }
    ]
  }
}
```

---

#### POST /api/employees
Create new employee (Admin only for own branch)

**Request:**
```json
{
  "employeeCode": "EMP002",
  "fullName": "Jane Smith",
  "email": "jane@example.com",
  "phone": "08198765432",
  "gender": "female",
  "position": "Staff",
  "employmentStatus": "permanent",
  "joinDate": "2024-01-01",
  "leaveQuota": 12
}
```

**Response (201):**
```json
{
  "success": true,
  "message": "Employee created successfully",
  "data": {
    "id": "uuid",
    "employeeCode": "EMP002",
    "fullName": "Jane Smith"
  }
}
```

**Errors:**
- `400`: Validation error
- `409`: Employee code or email already exists

---

#### PUT /api/employees/:id
Update employee

**Request:**
```json
{
  "fullName": "Jane Smith Updated",
  "phone": "08111111111",
  "position": "Senior Staff",
  "leaveQuota": 15
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Employee updated successfully"
}
```

---

#### DELETE /api/employees/:id
Soft delete employee

**Response (200):**
```json
{
  "success": true,
  "message": "Employee deleted successfully"
}
```

---

### 4. Leave Requests

#### GET /api/leave
Get leave requests with filters

**Query Parameters:**
- `page` (number, default: 1)
- `limit` (number, default: 20)
- `branchId` (uuid, optional - superadmin only)
- `employeeId` (uuid, optional)
- `status` (pending|approved|rejected, optional)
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
      "employee": {
        "id": "uuid",
        "fullName": "John Doe",
        "position": "Manager",
        "employeeCode": "EMP001"
      },
      "branch": {
        "id": "uuid",
        "name": "Jakarta Branch"
      },
      "startDate": "2024-01-15",
      "endDate": "2024-01-17",
      "totalDays": 3,
      "reason": "Family matters",
      "status": "pending",
      "submittedAt": "2024-01-10T10:00:00Z",
      "reviewedAt": null,
      "reviewedBy": null,
      "rejectionReason": null
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 50,
    "totalPages": 3
  }
}
```

---

#### GET /api/leave/:id
Get leave request details with history

**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "employee": {
      "id": "uuid",
      "fullName": "John Doe",
      "position": "Manager",
      "leaveQuota": 12,
      "leaveUsed": 3,
      "leaveRemaining": 9
    },
    "branch": {
      "id": "uuid",
      "name": "Jakarta Branch"
    },
    "startDate": "2024-01-15",
    "endDate": "2024-01-17",
    "totalDays": 3,
    "reason": "Family matters",
    "status": "approved",
    "submittedAt": "2024-01-10T10:00:00Z",
    "reviewedAt": "2024-01-11T14:30:00Z",
    "reviewedBy": {
      "id": "uuid",
      "email": "superadmin@example.com"
    },
    "rejectionReason": null,
    "history": [
      {
        "id": "uuid",
        "status": "submitted",
        "changedBy": {
          "email": "admin@example.com"
        },
        "notes": "Leave request submitted",
        "createdAt": "2024-01-10T10:00:00Z"
      },
      {
        "id": "uuid",
        "status": "approved",
        "changedBy": {
          "email": "superadmin@example.com"
        },
        "notes": "Approved",
        "createdAt": "2024-01-11T14:30:00Z"
      }
    ]
  }
}
```

---

#### POST /api/leave
Submit new leave request (Admin only)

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
  "message": "Leave request submitted successfully",
  "data": {
    "id": "uuid",
    "employeeId": "uuid",
    "startDate": "2024-01-20",
    "endDate": "2024-01-22",
    "totalDays": 3,
    "status": "pending"
  }
}
```

**Errors:**
- `400`: Validation errors:
  - "Cannot submit backdate leave request"
  - "Insufficient leave quota"
  - "Employee has pending leave request"
  - "Leave dates overlap with existing approved leave"

---

#### POST /api/leave/batch
Submit multiple leave requests (Admin only)

**Request:**
```json
{
  "requests": [
    {
      "employeeId": "uuid1",
      "startDate": "2024-01-20",
      "endDate": "2024-01-22",
      "reason": "Personal leave"
    },
    {
      "employeeId": "uuid2",
      "startDate": "2024-01-25",
      "endDate": "2024-01-26",
      "reason": "Sick leave"
    }
  ]
}
```

**Response (201):**
```json
{
  "success": true,
  "message": "Batch submission completed",
  "data": {
    "successful": 5,
    "failed": 1,
    "errors": [
      {
        "employeeId": "uuid3",
        "error": "Insufficient leave quota"
      }
    ]
  }
}
```

---

#### PUT /api/leave/:id
Edit leave request (only if status is rejected)

**Request:**
```json
{
  "startDate": "2024-01-21",
  "endDate": "2024-01-23",
  "reason": "Updated reason"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Leave request updated successfully"
}
```

**Errors:**
- `400`: "Can only edit rejected leave requests"

---

#### POST /api/leave/:id/approve
Approve leave request (SuperAdmin only)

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
  "message": "Leave request approved successfully"
}
```

**Errors:**
- `400`: "Leave request already processed"

---

#### POST /api/leave/:id/reject
Reject leave request (SuperAdmin only)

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
  "message": "Leave request rejected successfully"
}
```

---

#### POST /api/leave/:id/cancel
Cancel leave request (Admin only, only pending requests)

**Response (200):**
```json
{
  "success": true,
  "message": "Leave request cancelled successfully"
}
```

**Errors:**
- `400`: "Can only cancel pending leave requests"

---

### 5. Dashboard

#### GET /api/dashboard/superadmin
Get superadmin dashboard data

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
        "permanent": 300,
        "contract": 120,
        "internship": 30
      }
    },
    "employeesByBranch": [
      {
        "branchId": "uuid",
        "branchName": "Jakarta Branch",
        "total": 150,
        "active": 145,
        "inactive": 5
      },
      {
        "branchId": "uuid",
        "branchName": "Surabaya Branch",
        "total": 120,
        "active": 115,
        "inactive": 5
      }
    ],
    "recentLeaveRequests": [
      {
        "id": "uuid",
        "employeeName": "John Doe",
        "branchName": "Jakarta Branch",
        "startDate": "2024-01-20",
        "totalDays": 3,
        "status": "pending",
        "submittedAt": "2024-01-15T10:00:00Z"
      }
    ]
  }
}
```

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
        "startDate": "2024-01-15",
        "endDate": "2024-01-17",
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

---

### 6. Users (SuperAdmin Only)

#### GET /api/users
Get all admin users

**Query Parameters:**
- `page` (number, default: 1)
- `limit` (number, default: 20)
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
      "branch": {
        "id": "uuid",
        "name": "Jakarta Branch"
      },
      "isActive": true,
      "createdAt": "2024-01-01T00:00:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 15,
    "totalPages": 1
  }
}
```

---

#### POST /api/users
Create new admin user

**Request:**
```json
{
  "email": "admin.sby@example.com",
  "password": "SecurePass123!",
  "branchId": "uuid"
}
```

**Response (201):**
```json
{
  "success": true,
  "message": "Admin user created successfully",
  "data": {
    "id": "uuid",
    "email": "admin.sby@example.com",
    "role": "admin"
  }
}
```

---

#### PUT /api/users/:id
Update admin user

**Request:**
```json
{
  "email": "admin.new@example.com",
  "branchId": "uuid",
  "isActive": true
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "User updated successfully"
}
```

---

#### PUT /api/users/:id/password
Reset admin password

**Request:**
```json
{
  "newPassword": "NewSecurePass123!"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Password updated successfully"
}
```

---

### 7. CSV Import

#### POST /api/import/branches/preview
Preview branch CSV import (SuperAdmin only)

**Request:**
```
Content-Type: multipart/form-data
file: branches.csv
```

**CSV Format:**
```csv
name,code,address,phone
"Jakarta Branch","JKT001","Jl. Sudirman No. 1","021-12345678"
"Surabaya Branch","SBY001","Jl. Pemuda No. 10","031-12345678"
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "valid": [
      {
        "row": 1,
        "data": {
          "name": "Jakarta Branch",
          "code": "JKT001",
          "address": "Jl. Sudirman No. 1",
          "phone": "021-12345678"
        }
      }
    ],
    "invalid": [
      {
        "row": 3,
        "data": {
          "name": "",
          "code": "JKT002"
        },
        "errors": ["Name is required"]
      }
    ],
    "summary": {
      "total": 10,
      "valid": 8,
      "invalid": 2
    }
  }
}
```

---

#### POST /api/import/branches/commit
Commit branch CSV import

**Request:**
```json
{
  "data": [
    {
      "name": "Jakarta Branch",
      "code": "JKT001",
      "address": "Jl. Sudirman No. 1",
      "phone": "021-12345678"
    }
  ]
}
```

**Response (201):**
```json
{
  "success": true,
  "message": "Import completed successfully",
  "data": {
    "successful": 8,
    "failed": 0
  }
}
```

---

#### POST /api/import/employees/preview
Preview employee CSV import

**CSV Format:**
```csv
employeeCode,fullName,email,phone,gender,position,employmentStatus,joinDate,branchCode
"EMP001","John Doe","john@example.com","08123456789","male","Manager","permanent","2023-01-01","JKT001"
```

---

#### POST /api/import/employees/commit
Commit employee CSV import

---

### 8. Export

#### GET /api/export/leave/pdf
Export leave data to PDF

**Query Parameters:**
- All leave filter parameters
- `filename` (string, optional)

**Response:**
```
Content-Type: application/pdf
Content-Disposition: attachment; filename="leave-report-2024-01-15.pdf"

[PDF Binary Data]
```

---

#### GET /api/export/leave/excel
Export leave data to Excel

**Query Parameters:**
- All leave filter parameters
- `filename` (string, optional)

**Response:**
```
Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
Content-Disposition: attachment; filename="leave-report-2024-01-15.xlsx"

[Excel Binary Data]
```

---

## ⚠️ Error Responses

### Standard Error Format

```json
{
  "success": false,
  "error": "Error message",
  "statusCode": 400,
  "details": {
    "field": "Specific error for field"
  }
}
```

### Common Status Codes

- `200`: Success
- `201`: Created
- `400`: Bad Request (validation error)
- `401`: Unauthorized (not logged in)
- `403`: Forbidden (insufficient permissions)
- `404`: Not Found
- `409`: Conflict (duplicate data)
- `422`: Unprocessable Entity (business logic error)
- `500`: Internal Server Error

---

## 🔒 Role-Based Access

### SuperAdmin Access
- All endpoints
- Cross-branch operations
- User management
- CSV import

### Admin Access
- Own branch data only
- Employee management (own branch)
- Leave submission
- Dashboard (own branch)

---

## 📊 Pagination Standard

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

## 🔍 Search & Filter Standards

### Date Filters
- Format: `YYYY-MM-DD`
- Always inclusive

### Boolean Filters
- `true`, `false`, or omit for all

### Sort Parameters
- `sortBy`: field name
- `sortOrder`: `asc` or `desc`

---

## 📝 Validation Rules

### Email
- Valid email format
- Unique in users table

### Password
- Minimum 8 characters
- At least 1 uppercase
- At least 1 lowercase
- At least 1 number
- At least 1 special character

### Employee Code
- Alphanumeric
- Unique
- 3-20 characters

### Branch Code
- Alphanumeric
- Unique
- 3-10 characters

### Leave Dates
- start_date <= end_date
- No backdate (>= today)
- Valid date format

---

**API Version:** 1.0.0  
**Last Updated:** 2024-01-15

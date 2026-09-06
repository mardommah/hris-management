# NeoHRIS - Database Design

## 🗄️ Database Overview

**Database Type:** MySQL (Cloudflare D1)  
**ORM:** Drizzle ORM  
**Migration Tool:** Drizzle Kit

## 📊 Entity Relationship Diagram

```
┌─────────────────┐
│     users       │
├─────────────────┤
│ id (PK)         │
│ email           │◄──────────┐
│ password_hash   │           │
│ role            │           │
│ branch_id (FK)  │───┐       │
│ is_active       │   │       │
│ created_at      │   │       │
│ updated_at      │   │       │
└─────────────────┘   │       │
                      │       │
                      ▼       │
┌─────────────────┐         │
│    branches     │         │
├─────────────────┤         │
│ id (PK)         │◄────────┼───┐
│ name            │         │   │
│ code            │         │   │
│ address         │         │   │
│ phone           │         │   │
│ is_active       │         │   │
│ created_at      │         │   │
│ updated_at      │         │   │
│ created_by (FK) │─────────┘   │
└─────────────────┘             │
        ▲                        │
        │                        │
        │                        │
┌─────────────────┐             │
│   employees     │             │
├─────────────────┤             │
│ id (PK)         │             │
│ branch_id (FK)  │─────────────┘
│ employee_code   │
│ full_name       │
│ email           │
│ phone           │
│ gender          │
│ position        │
│ employment_st.  │
│ join_date       │
│ leave_quota     │
│ leave_used      │
│ is_active       │
│ created_at      │
│ updated_at      │
└─────────────────┘
        ▲
        │
        │
┌─────────────────┐             ┌─────────────────┐
│ leave_requests  │             │  leave_history  │
├─────────────────┤             ├─────────────────┤
│ id (PK)         │◄────────────│ id (PK)         │
│ employee_id(FK) │─────────────┤ leave_req_id(FK)│
│ branch_id (FK)  │             │ status          │
│ start_date      │             │ changed_by (FK) │───┐
│ end_date        │             │ notes           │   │
│ total_days      │             │ created_at      │   │
│ reason          │             └─────────────────┘   │
│ status          │                                   │
│ submitted_at    │                                   │
│ reviewed_at     │                                   │
│ reviewed_by(FK) │───────────────────────────────────┘
│ rejection_rsn   │
│ created_at      │
│ updated_at      │
└─────────────────┘
```

## 📋 Table Definitions

### 1. users

**Purpose:** Store system users (SuperAdmin & Admin per cabang)

| Column        | Type         | Constraints                    | Description                |
|---------------|--------------|--------------------------------|----------------------------|
| id            | UUID         | PRIMARY KEY                    | Unique identifier          |
| email         | VARCHAR(255) | NOT NULL, UNIQUE               | User email/username        |
| password_hash | VARCHAR(255) | NOT NULL                       | Bcrypt hashed password     |
| role          | ENUM         | NOT NULL                       | 'superadmin' or 'admin'    |
| branch_id     | UUID         | FOREIGN KEY, NULL              | NULL for superadmin        |
| is_active     | BOOLEAN      | NOT NULL, DEFAULT true         | Account status             |
| created_at    | TIMESTAMP    | NOT NULL, DEFAULT CURRENT_TS   | Creation timestamp         |
| updated_at    | TIMESTAMP    | NOT NULL, DEFAULT CURRENT_TS   | Update timestamp           |

**Indexes:**
- PRIMARY KEY (id)
- UNIQUE INDEX (email)
- INDEX (branch_id)
- INDEX (role, is_active)

**Constraints:**
- CHECK: role IN ('superadmin', 'admin')
- CHECK: If role = 'admin', branch_id NOT NULL
- FOREIGN KEY (branch_id) REFERENCES branches(id)

---

### 2. branches

**Purpose:** Store company branch/outlet information

| Column     | Type         | Constraints                    | Description              |
|------------|--------------|--------------------------------|--------------------------|
| id         | UUID         | PRIMARY KEY                    | Unique identifier        |
| name       | VARCHAR(255) | NOT NULL                       | Branch name              |
| code       | VARCHAR(50)  | NOT NULL, UNIQUE               | Branch code (e.g. JKT001)|
| address    | TEXT         | NOT NULL                       | Full address             |
| phone      | VARCHAR(20)  | NOT NULL                       | Contact phone            |
| is_active  | BOOLEAN      | NOT NULL, DEFAULT true         | Branch status            |
| created_at | TIMESTAMP    | NOT NULL, DEFAULT CURRENT_TS   | Creation timestamp       |
| updated_at | TIMESTAMP    | NOT NULL, DEFAULT CURRENT_TS   | Update timestamp         |
| created_by | UUID         | FOREIGN KEY                    | SuperAdmin who created   |

**Indexes:**
- PRIMARY KEY (id)
- UNIQUE INDEX (code)
- INDEX (is_active)
- INDEX (created_by)

**Constraints:**
- FOREIGN KEY (created_by) REFERENCES users(id)

---

### 3. employees

**Purpose:** Store employee master data

| Column            | Type         | Constraints                    | Description                  |
|-------------------|--------------|--------------------------------|------------------------------|
| id                | UUID         | PRIMARY KEY                    | Unique identifier            |
| branch_id         | UUID         | FOREIGN KEY, NOT NULL          | Associated branch            |
| employee_code     | VARCHAR(50)  | NOT NULL, UNIQUE               | Employee ID (e.g. EMP001)    |
| full_name         | VARCHAR(255) | NOT NULL                       | Full name                    |
| email             | VARCHAR(255) | NOT NULL, UNIQUE               | Email address                |
| phone             | VARCHAR(20)  | NOT NULL                       | Phone number                 |
| gender            | ENUM         | NOT NULL                       | 'male' or 'female'           |
| position          | VARCHAR(100) | NOT NULL                       | Job position/title           |
| employment_status | ENUM         | NOT NULL                       | Employment type              |
| join_date         | DATE         | NOT NULL                       | Start working date           |
| leave_quota       | INTEGER      | NOT NULL, DEFAULT 12           | Annual leave quota           |
| leave_used        | INTEGER      | NOT NULL, DEFAULT 0            | Used leave days              |
| is_active         | BOOLEAN      | NOT NULL, DEFAULT true         | Employment status            |
| created_at        | TIMESTAMP    | NOT NULL, DEFAULT CURRENT_TS   | Creation timestamp           |
| updated_at        | TIMESTAMP    | NOT NULL, DEFAULT CURRENT_TS   | Update timestamp             |

**Indexes:**
- PRIMARY KEY (id)
- UNIQUE INDEX (employee_code)
- UNIQUE INDEX (email)
- INDEX (branch_id)
- INDEX (is_active)
- INDEX (gender)
- INDEX (employment_status)
- COMPOSITE INDEX (branch_id, is_active)

**Constraints:**
- CHECK: gender IN ('male', 'female')
- CHECK: employment_status IN ('permanent', 'contract', 'internship')
- CHECK: leave_quota >= 0
- CHECK: leave_used >= 0
- CHECK: leave_used <= leave_quota
- FOREIGN KEY (branch_id) REFERENCES branches(id)

**Virtual Column:**
```sql
leave_remaining = leave_quota - leave_used
```

---

### 4. leave_requests

**Purpose:** Store employee leave/cuti requests

| Column          | Type         | Constraints                    | Description                    |
|-----------------|--------------|--------------------------------|--------------------------------|
| id              | UUID         | PRIMARY KEY                    | Unique identifier              |
| employee_id     | UUID         | FOREIGN KEY, NOT NULL          | Requesting employee            |
| branch_id       | UUID         | FOREIGN KEY, NOT NULL          | Employee's branch              |
| start_date      | DATE         | NOT NULL                       | Leave start date               |
| end_date        | DATE         | NOT NULL                       | Leave end date                 |
| total_days      | INTEGER      | NOT NULL                       | Total leave days               |
| reason          | TEXT         | NOT NULL                       | Leave reason                   |
| status          | ENUM         | NOT NULL, DEFAULT 'pending'    | Request status                 |
| submitted_at    | TIMESTAMP    | NOT NULL, DEFAULT CURRENT_TS   | Submission timestamp           |
| reviewed_at     | TIMESTAMP    | NULL                           | Review timestamp               |
| reviewed_by     | UUID         | FOREIGN KEY, NULL              | SuperAdmin who reviewed        |
| rejection_reason| TEXT         | NULL                           | Reason if rejected             |
| created_at      | TIMESTAMP    | NOT NULL, DEFAULT CURRENT_TS   | Creation timestamp             |
| updated_at      | TIMESTAMP    | NOT NULL, DEFAULT CURRENT_TS   | Update timestamp               |

**Indexes:**
- PRIMARY KEY (id)
- INDEX (employee_id)
- INDEX (branch_id)
- INDEX (status)
- INDEX (start_date, end_date)
- INDEX (submitted_at)
- COMPOSITE INDEX (employee_id, status)
- COMPOSITE INDEX (branch_id, status)
- COMPOSITE INDEX (start_date, status)

**Constraints:**
- CHECK: status IN ('pending', 'approved', 'rejected', 'cancelled')
- CHECK: end_date >= start_date
- CHECK: total_days > 0
- CHECK: start_date >= CURRENT_DATE (no backdate)
- FOREIGN KEY (employee_id) REFERENCES employees(id)
- FOREIGN KEY (branch_id) REFERENCES branches(id)
- FOREIGN KEY (reviewed_by) REFERENCES users(id)

**Triggers:**
1. BEFORE INSERT: Calculate total_days
2. AFTER INSERT: Create leave_history entry with 'submitted' status
3. AFTER UPDATE: Create leave_history entry if status changed
4. AFTER UPDATE (approved): Update employees.leave_used

---

### 5. leave_history

**Purpose:** Track leave request status changes (audit trail)

| Column           | Type         | Constraints                    | Description                |
|------------------|--------------|--------------------------------|----------------------------|
| id               | UUID         | PRIMARY KEY                    | Unique identifier          |
| leave_request_id | UUID         | FOREIGN KEY, NOT NULL          | Related leave request      |
| status           | ENUM         | NOT NULL                       | Status at this point       |
| changed_by       | UUID         | FOREIGN KEY, NOT NULL          | User who made the change   |
| notes            | TEXT         | NULL                           | Additional notes           |
| created_at       | TIMESTAMP    | NOT NULL, DEFAULT CURRENT_TS   | Change timestamp           |

**Indexes:**
- PRIMARY KEY (id)
- INDEX (leave_request_id)
- INDEX (created_at)

**Constraints:**
- CHECK: status IN ('submitted', 'approved', 'rejected', 'cancelled', 'edited')
- FOREIGN KEY (leave_request_id) REFERENCES leave_requests(id)
- FOREIGN KEY (changed_by) REFERENCES users(id)

---

## 🔧 Drizzle Schema Definition

```typescript
// src/server/db/schema/users.schema.ts

import { pgTable, uuid, varchar, pgEnum, boolean, timestamp } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { branches } from './branches.schema';

export const roleEnum = pgEnum('role', ['superadmin', 'admin']);

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  role: roleEnum('role').notNull(),
  branchId: uuid('branch_id').references(() => branches.id),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow()
});

export const usersRelations = relations(users, ({ one }) => ({
  branch: one(branches, {
    fields: [users.branchId],
    references: [branches.id]
  })
}));
```

```typescript
// src/server/db/schema/branches.schema.ts

import { pgTable, uuid, varchar, text, boolean, timestamp } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { users } from './users.schema';
import { employees } from './employees.schema';

export const branches = pgTable('branches', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 255 }).notNull(),
  code: varchar('code', { length: 50 }).notNull().unique(),
  address: text('address').notNull(),
  phone: varchar('phone', { length: 20 }).notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  createdBy: uuid('created_by').references(() => users.id).notNull()
});

export const branchesRelations = relations(branches, ({ one, many }) => ({
  creator: one(users, {
    fields: [branches.createdBy],
    references: [users.id]
  }),
  employees: many(employees),
  admins: many(users)
}));
```

```typescript
// src/server/db/schema/employees.schema.ts

import { pgTable, uuid, varchar, text, pgEnum, date, integer, boolean, timestamp } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { branches } from './branches.schema';
import { leaveRequests } from './leave-requests.schema';

export const genderEnum = pgEnum('gender', ['male', 'female']);
export const employmentStatusEnum = pgEnum('employment_status', ['permanent', 'contract', 'internship']);

export const employees = pgTable('employees', {
  id: uuid('id').primaryKey().defaultRandom(),
  branchId: uuid('branch_id').references(() => branches.id).notNull(),
  employeeCode: varchar('employee_code', { length: 50 }).notNull().unique(),
  fullName: varchar('full_name', { length: 255 }).notNull(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  phone: varchar('phone', { length: 20 }).notNull(),
  gender: genderEnum('gender').notNull(),
  position: varchar('position', { length: 100 }).notNull(),
  employmentStatus: employmentStatusEnum('employment_status').notNull(),
  joinDate: date('join_date').notNull(),
  leaveQuota: integer('leave_quota').notNull().default(12),
  leaveUsed: integer('leave_used').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow()
});

export const employeesRelations = relations(employees, ({ one, many }) => ({
  branch: one(branches, {
    fields: [employees.branchId],
    references: [branches.id]
  }),
  leaveRequests: many(leaveRequests)
}));
```

```typescript
// src/server/db/schema/leave-requests.schema.ts

import { pgTable, uuid, date, integer, text, pgEnum, timestamp } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { employees } from './employees.schema';
import { branches } from './branches.schema';
import { users } from './users.schema';
import { leaveHistory } from './leave-history.schema';

export const leaveStatusEnum = pgEnum('leave_status', ['pending', 'approved', 'rejected', 'cancelled']);

export const leaveRequests = pgTable('leave_requests', {
  id: uuid('id').primaryKey().defaultRandom(),
  employeeId: uuid('employee_id').references(() => employees.id).notNull(),
  branchId: uuid('branch_id').references(() => branches.id).notNull(),
  startDate: date('start_date').notNull(),
  endDate: date('end_date').notNull(),
  totalDays: integer('total_days').notNull(),
  reason: text('reason').notNull(),
  status: leaveStatusEnum('status').notNull().default('pending'),
  submittedAt: timestamp('submitted_at').notNull().defaultNow(),
  reviewedAt: timestamp('reviewed_at'),
  reviewedBy: uuid('reviewed_by').references(() => users.id),
  rejectionReason: text('rejection_reason'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow()
});

export const leaveRequestsRelations = relations(leaveRequests, ({ one, many }) => ({
  employee: one(employees, {
    fields: [leaveRequests.employeeId],
    references: [employees.id]
  }),
  branch: one(branches, {
    fields: [leaveRequests.branchId],
    references: [branches.id]
  }),
  reviewer: one(users, {
    fields: [leaveRequests.reviewedBy],
    references: [users.id]
  }),
  history: many(leaveHistory)
}));
```

```typescript
// src/server/db/schema/leave-history.schema.ts

import { pgTable, uuid, text, pgEnum, timestamp } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { leaveRequests } from './leave-requests.schema';
import { users } from './users.schema';

export const historyStatusEnum = pgEnum('history_status', ['submitted', 'approved', 'rejected', 'cancelled', 'edited']);

export const leaveHistory = pgTable('leave_history', {
  id: uuid('id').primaryKey().defaultRandom(),
  leaveRequestId: uuid('leave_request_id').references(() => leaveRequests.id).notNull(),
  status: historyStatusEnum('status').notNull(),
  changedBy: uuid('changed_by').references(() => users.id).notNull(),
  notes: text('notes'),
  createdAt: timestamp('created_at').notNull().defaultNow()
});

export const leaveHistoryRelations = relations(leaveHistory, ({ one }) => ({
  leaveRequest: one(leaveRequests, {
    fields: [leaveHistory.leaveRequestId],
    references: [leaveRequests.id]
  }),
  changedByUser: one(users, {
    fields: [leaveHistory.changedBy],
    references: [users.id]
  })
}));
```

## 🔍 Common Queries

### 1. Get Employee Leave Summary

```typescript
const summary = await db
  .select({
    employeeId: employees.id,
    employeeName: employees.fullName,
    position: employees.position,
    leaveQuota: employees.leaveQuota,
    leaveUsed: employees.leaveUsed,
    leaveRemaining: sql`${employees.leaveQuota} - ${employees.leaveUsed}`,
    pendingCount: sql`COUNT(CASE WHEN ${leaveRequests.status} = 'pending' THEN 1 END)`,
    approvedCount: sql`COUNT(CASE WHEN ${leaveRequests.status} = 'approved' THEN 1 END)`,
    rejectedCount: sql`COUNT(CASE WHEN ${leaveRequests.status} = 'rejected' THEN 1 END)`
  })
  .from(employees)
  .leftJoin(leaveRequests, eq(employees.id, leaveRequests.employeeId))
  .where(eq(employees.branchId, branchId))
  .groupBy(employees.id);
```

### 2. Get Pending Leave Requests with Employee Info

```typescript
const pending = await db
  .select({
    id: leaveRequests.id,
    employeeName: employees.fullName,
    employeeCode: employees.employeeCode,
    branchName: branches.name,
    startDate: leaveRequests.startDate,
    endDate: leaveRequests.endDate,
    totalDays: leaveRequests.totalDays,
    reason: leaveRequests.reason,
    submittedAt: leaveRequests.submittedAt
  })
  .from(leaveRequests)
  .innerJoin(employees, eq(leaveRequests.employeeId, employees.id))
  .innerJoin(branches, eq(leaveRequests.branchId, branches.id))
  .where(eq(leaveRequests.status, 'pending'))
  .orderBy(desc(leaveRequests.submittedAt));
```

### 3. Check for Overlapping Leave

```typescript
const overlapping = await db
  .select()
  .from(leaveRequests)
  .where(
    and(
      eq(leaveRequests.employeeId, employeeId),
      eq(leaveRequests.status, 'approved'),
      or(
        and(
          lte(leaveRequests.startDate, endDate),
          gte(leaveRequests.endDate, startDate)
        )
      )
    )
  );
```

### 4. Dashboard - Employees per Branch

```typescript
const employeesByBranch = await db
  .select({
    branchId: branches.id,
    branchName: branches.name,
    total: sql`COUNT(${employees.id})`,
    active: sql`COUNT(CASE WHEN ${employees.isActive} = true THEN 1 END)`,
    inactive: sql`COUNT(CASE WHEN ${employees.isActive} = false THEN 1 END)`
  })
  .from(branches)
  .leftJoin(employees, eq(branches.id, employees.branchId))
  .where(eq(branches.isActive, true))
  .groupBy(branches.id)
  .orderBy(desc(sql`COUNT(${employees.id})`));
```

## 🚀 Migrations

### Initial Migration

```sql
-- Migration: 0001_initial_schema.sql

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create enums
CREATE TYPE role AS ENUM ('superadmin', 'admin');
CREATE TYPE gender AS ENUM ('male', 'female');
CREATE TYPE employment_status AS ENUM ('permanent', 'contract', 'internship');
CREATE TYPE leave_status AS ENUM ('pending', 'approved', 'rejected', 'cancelled');
CREATE TYPE history_status AS ENUM ('submitted', 'approved', 'rejected', 'cancelled', 'edited');

-- Create users table
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role role NOT NULL,
  branch_id UUID,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create branches table
CREATE TABLE branches (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  code VARCHAR(50) NOT NULL UNIQUE,
  address TEXT NOT NULL,
  phone VARCHAR(20) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by UUID NOT NULL REFERENCES users(id)
);

-- Create employees table
CREATE TABLE employees (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  branch_id UUID NOT NULL REFERENCES branches(id),
  employee_code VARCHAR(50) NOT NULL UNIQUE,
  full_name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  phone VARCHAR(20) NOT NULL,
  gender gender NOT NULL,
  position VARCHAR(100) NOT NULL,
  employment_status employment_status NOT NULL,
  join_date DATE NOT NULL,
  leave_quota INTEGER NOT NULL DEFAULT 12 CHECK (leave_quota >= 0),
  leave_used INTEGER NOT NULL DEFAULT 0 CHECK (leave_used >= 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (leave_used <= leave_quota)
);

-- Create leave_requests table
CREATE TABLE leave_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  employee_id UUID NOT NULL REFERENCES employees(id),
  branch_id UUID NOT NULL REFERENCES branches(id),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  total_days INTEGER NOT NULL CHECK (total_days > 0),
  reason TEXT NOT NULL,
  status leave_status NOT NULL DEFAULT 'pending',
  submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TIMESTAMP,
  reviewed_by UUID REFERENCES users(id),
  rejection_reason TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (end_date >= start_date),
  CHECK (start_date >= CURRENT_DATE)
);

-- Create leave_history table
CREATE TABLE leave_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  leave_request_id UUID NOT NULL REFERENCES leave_requests(id),
  status history_status NOT NULL,
  changed_by UUID NOT NULL REFERENCES users(id),
  notes TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes
CREATE INDEX idx_users_branch ON users(branch_id);
CREATE INDEX idx_users_role_active ON users(role, is_active);
CREATE INDEX idx_branches_active ON branches(is_active);
CREATE INDEX idx_employees_branch ON employees(branch_id);
CREATE INDEX idx_employees_active ON employees(is_active);
CREATE INDEX idx_employees_branch_active ON employees(branch_id, is_active);
CREATE INDEX idx_leave_requests_employee ON leave_requests(employee_id);
CREATE INDEX idx_leave_requests_branch ON leave_requests(branch_id);
CREATE INDEX idx_leave_requests_status ON leave_requests(status);
CREATE INDEX idx_leave_requests_dates ON leave_requests(start_date, end_date);
CREATE INDEX idx_leave_requests_employee_status ON leave_requests(employee_id, status);
CREATE INDEX idx_leave_history_request ON leave_history(leave_request_id);

-- Add foreign key constraint for users.branch_id
ALTER TABLE users ADD CONSTRAINT fk_users_branch 
  FOREIGN KEY (branch_id) REFERENCES branches(id);
```

### Seed Data

```sql
-- Seed: 0002_seed_data.sql

-- Insert superadmin user (password: Admin123!)
INSERT INTO users (id, email, password_hash, role, branch_id, is_active)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'superadmin@neohris.com',
  '$2b$10$rQVZvVzPxJqXzBKZYJ.kceqT8jJ4tZODKL7kLRr7Qo.aJYZqYZqYZ', -- Hash of Admin123!
  'superadmin',
  NULL,
  true
);
```

## 📝 Data Integrity Rules

### 1. Leave Quota Validation
- `leave_used` cannot exceed `leave_quota`
- Enforced by CHECK constraint and application logic

### 2. Date Validation
- `end_date` >= `start_date` in leave_requests
- `start_date` >= CURRENT_DATE (no backdate)
- Enforced by CHECK constraint

### 3. Role-Branch Relationship
- If user.role = 'admin', branch_id MUST NOT be NULL
- If user.role = 'superadmin', branch_id MUST be NULL
- Enforced by application logic

### 4. Leave Request Validations (Application Level)
- No overlapping approved leaves for same employee
- Employee must have sufficient leave quota
- No pending leave requests when submitting new one

### 5. Referential Integrity
- All foreign keys have ON DELETE RESTRICT by default
- Soft delete used for branches, employees, users

## 🔐 Security Considerations

1. **Password Storage**: Bcrypt with salt rounds = 10
2. **Sensitive Data**: No credit card or financial data stored
3. **Audit Trail**: All status changes tracked in leave_history
4. **Soft Deletes**: is_active flag instead of hard deletes
5. **Data Isolation**: Branch-level data isolation for admins

---

**Database Version:** 1.0.0  
**Last Updated:** 2024-01-15

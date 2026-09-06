# NeoHRIS - Technical Architecture

## 🏗️ Architecture Overview

NeoHRIS menggunakan arsitektur **Monorepo Monolithic** yang dioptimalkan untuk Cloudflare Workers dengan pemisahan logic yang jelas namun tetap dalam satu codebase.

```
┌─────────────────────────────────────────────────────────┐
│                    Cloudflare Workers                    │
├─────────────────────────────────────────────────────────┤
│                                                           │
│  ┌─────────────────────────────────────────────────┐   │
│  │            Elysia.js Application                 │   │
│  │                                                   │   │
│  │  ┌──────────────┐      ┌──────────────┐        │   │
│  │  │   Static     │      │  API Routes  │        │   │
│  │  │   Server     │      │              │        │   │
│  │  │  (Svelte)    │      │  /api/*      │        │   │
│  │  └──────────────┘      └──────────────┘        │   │
│  │                                                   │   │
│  │  ┌────────────────────────────────────────────┐ │   │
│  │  │         Middleware Layer                   │ │   │
│  │  │  • Auth   • CORS   • Rate Limit   • Log   │ │   │
│  │  └────────────────────────────────────────────┘ │   │
│  │                                                   │   │
│  │  ┌────────────────────────────────────────────┐ │   │
│  │  │          Business Logic Layer              │ │   │
│  │  │  • Auth   • Branches  • Employees          │ │   │
│  │  │  • Leave  • Dashboard • Users              │ │   │
│  │  └────────────────────────────────────────────┘ │   │
│  │                                                   │   │
│  │  ┌────────────────────────────────────────────┐ │   │
│  │  │         Data Access Layer (Drizzle)        │ │   │
│  │  └────────────────────────────────────────────┘ │   │
│  └─────────────────────────────────────────────────┘   │
│                         │                               │
│                         ▼                               │
│              ┌──────────────────────┐                  │
│              │   Cloudflare D1      │                  │
│              │   (MySQL Database)   │                  │
│              └──────────────────────┘                  │
│                                                          │
│              ┌──────────────────────┐                  │
│              │   Cloudflare R2      │                  │
│              │   (File Storage)     │                  │
│              └──────────────────────┘                  │
└─────────────────────────────────────────────────────────┘
```

## 🔧 Module Architecture

### Server Modules Structure

```
src/server/modules/
├── auth/
│   ├── auth.controller.ts       # Route handlers
│   ├── auth.service.ts          # Business logic
│   ├── auth.validators.ts       # Input validation
│   └── auth.utils.ts            # Helper functions
├── branches/
│   ├── branches.controller.ts
│   ├── branches.service.ts
│   ├── branches.validators.ts
│   └── branches.utils.ts
├── employees/
├── leave/
├── dashboard/
└── users/
```

### Separation of Concerns

#### 1. **Controller Layer** (*.controller.ts)
- Handle HTTP requests/responses
- Call service layer
- Return formatted responses
- Max 50 lines per handler

```typescript
// Example: leave.controller.ts
export const getLeaveRequests = async (ctx: Context) => {
  const query = validateQuery(ctx.query);
  const user = ctx.get('user');
  
  const result = await leaveService.getLeaveRequests(query, user);
  
  return ctx.json({
    success: true,
    data: result.data,
    pagination: result.pagination
  });
};
```

#### 2. **Service Layer** (*.service.ts)
- Business logic
- Data validation
- Database operations via repositories
- Max 80 lines per function

```typescript
// Example: leave.service.ts
export const getLeaveRequests = async (query, user) => {
  // Validate quota
  await validateLeaveQuota(query.employeeId);
  
  // Check pending requests
  await checkPendingRequests(query.employeeId);
  
  // Get data with filters
  const data = await leaveRepository.findMany(query, user.role);
  
  return formatLeaveData(data);
};
```

#### 3. **Repository Layer** (*.repository.ts)
- Database queries only
- Use Drizzle ORM
- Return raw data
- Max 60 lines per function

```typescript
// Example: leave.repository.ts
export const findMany = async (filters, role) => {
  const query = db
    .select()
    .from(leaveRequests)
    .where(buildWhereClause(filters, role))
    .limit(filters.limit)
    .offset(filters.offset);
    
  return await query;
};
```

## 🎨 Frontend Architecture

### Component Hierarchy

```
src/client/src/lib/components/
├── ui/                          # Atomic components
│   ├── Button.svelte           # < 50 lines
│   ├── Input.svelte
│   ├── Select.svelte
│   ├── Modal.svelte
│   ├── Badge.svelte
│   ├── Card.svelte
│   └── Spinner.svelte
├── forms/                       # Form components
│   ├── FormField.svelte        # < 60 lines
│   ├── DatePicker.svelte
│   ├── LeaveForm.svelte        # < 100 lines
│   └── SearchBar.svelte
├── tables/                      # Table components
│   ├── DataTable.svelte        # < 100 lines
│   ├── Pagination.svelte
│   └── TableFilter.svelte
├── charts/                      # Chart components
│   ├── BarChart.svelte
│   ├── PieChart.svelte
│   └── LineChart.svelte
└── layouts/                     # Layout components
    ├── Sidebar.svelte
    ├── Header.svelte
    └── PageLayout.svelte
```

### State Management

```typescript
// src/client/src/lib/stores/

// 1. Auth Store
export const authStore = writable({
  user: null,
  token: null,
  isAuthenticated: false
});

// 2. Leave Store
export const leaveStore = writable({
  requests: [],
  filters: {},
  pagination: {}
});

// 3. UI Store
export const uiStore = writable({
  sidebarOpen: true,
  modalOpen: false,
  loading: false
});
```

### Service Layer (API Calls)

```typescript
// src/client/src/lib/services/api.ts

class ApiService {
  private baseURL = '/api';
  
  async get(endpoint: string, params?: object) {
    // Implementation with error handling
  }
  
  async post(endpoint: string, data: object) {
    // Implementation with error handling
  }
  
  // ... other methods
}

export const api = new ApiService();
```

## 🔐 Authentication Flow

```
┌─────────┐
│  Login  │
└────┬────┘
     │
     ▼
┌─────────────────────┐
│  Validate Creds     │
└────┬────────────────┘
     │
     ▼
┌─────────────────────┐
│  Generate JWT       │
└────┬────────────────┘
     │
     ▼
┌─────────────────────┐
│  Set HttpOnly       │
│  Cookie             │
└────┬────────────────┘
     │
     ▼
┌─────────────────────┐
│  Return User Data   │
└─────────────────────┘

Subsequent Requests:
┌──────────┐
│ Request  │
└────┬─────┘
     │
     ▼
┌─────────────────────┐
│ Extract JWT from    │
│ Cookie              │
└────┬────────────────┘
     │
     ▼
┌─────────────────────┐
│ Verify & Decode     │
└────┬────────────────┘
     │
     ▼
┌─────────────────────┐
│ Attach User to      │
│ Context             │
└────┬────────────────┘
     │
     ▼
┌─────────────────────┐
│ Process Request     │
└─────────────────────┘
```

## 📊 Data Flow

### Leave Request Submission Flow

```
Frontend (Svelte)
    │
    │ 1. User fills form
    │
    ▼
Validation (Client)
    │
    │ 2. Validate dates, quota
    │
    ▼
API Request (POST /api/leave)
    │
    │ 3. Send data with auth token
    │
    ▼
Middleware (Auth)
    │
    │ 4. Verify JWT, extract user
    │
    ▼
Controller (leave.controller.ts)
    │
    │ 5. Parse request, call service
    │
    ▼
Service (leave.service.ts)
    │
    │ 6. Business logic validation:
    │    - Check quota
    │    - Check pending requests
    │    - Validate no backdate
    │
    ▼
Repository (leave.repository.ts)
    │
    │ 7. Insert to database
    │
    ▼
Database (D1)
    │
    │ 8. Return inserted data
    │
    ▼
Response Chain
    │
    │ 9. Format response
    │
    ▼
Frontend (Svelte)
    │
    │ 10. Update UI, show success
```

## 🧩 Reusable Utilities

### 1. Date Utilities (max 100 lines)

```typescript
// src/shared/utils/date.utils.ts

export const isBackdate = (date: string): boolean => {
  // Check if date is in the past
};

export const calculateDays = (start: string, end: string): number => {
  // Calculate working days between dates
};

export const formatDate = (date: Date): string => {
  // Format date to YYYY-MM-DD
};

export const isWeekend = (date: Date): boolean => {
  // Check if date is weekend
};
```

### 2. Validation Utilities

```typescript
// src/shared/utils/validation.utils.ts

export const validateEmail = (email: string): boolean => {
  // Validate email format
};

export const validatePassword = (password: string): boolean => {
  // Validate password strength
};

export const sanitizeInput = (input: string): string => {
  // Sanitize user input
};
```

### 3. Response Formatters

```typescript
// src/server/utils/response.utils.ts

export const successResponse = (data: any, message?: string) => {
  return {
    success: true,
    message,
    data
  };
};

export const errorResponse = (error: string, statusCode: number) => {
  return {
    success: false,
    error,
    statusCode
  };
};

export const paginatedResponse = (data: any[], pagination: Pagination) => {
  return {
    success: true,
    data,
    pagination: {
      page: pagination.page,
      limit: pagination.limit,
      total: pagination.total,
      totalPages: Math.ceil(pagination.total / pagination.limit)
    }
  };
};
```

## 🔄 CSV Import Architecture

```
Upload CSV File
    │
    ▼
Parse with Papa Parse
    │
    ▼
Validate Headers
    │
    ▼
Validate Each Row
    │
    ├─── Valid Rows ────┐
    │                   │
    └─── Invalid Rows   │
         (collect errors)│
                        │
                        ▼
                Show Preview
                        │
                        ▼
                User Confirms
                        │
                        ▼
                Batch Insert
                        │
                        ▼
                Return Summary
                (success/failed)
```

### CSV Validator Structure

```typescript
// src/server/utils/csv-validator.ts

interface ValidationResult {
  valid: boolean;
  errors: string[];
  data: any;
}

export const validateEmployeeRow = (row: any): ValidationResult => {
  // Validate employee CSV row
  // Max 80 lines
};

export const validateBranchRow = (row: any): ValidationResult => {
  // Validate branch CSV row
  // Max 80 lines
};
```

## 📤 Export Architecture

### PDF Export Flow

```typescript
// src/server/utils/pdf-generator.ts

export const generateLeavePDF = async (data: Leave[], filters: any) => {
  // 1. Initialize jsPDF
  // 2. Add header with company logo
  // 3. Add filters info
  // 4. Add table with data
  // 5. Add footer with page numbers
  // 6. Return PDF buffer
  // Max 100 lines
};
```

### Excel Export Flow

```typescript
// src/server/utils/excel-generator.ts

export const generateLeaveExcel = async (data: Leave[], filters: any) => {
  // 1. Initialize XLSX workbook
  // 2. Add sheet with data
  // 3. Style headers
  // 4. Add filters info
  // 5. Return buffer
  // Max 80 lines
};
```

## 🧪 Testing Architecture

### 1. Unit Test Example

```typescript
// tests/unit/utils/date.utils.test.ts

import { describe, it, expect } from 'vitest';
import { calculateDays, isBackdate } from '@/shared/utils/date.utils';

describe('Date Utils', () => {
  describe('calculateDays', () => {
    it('should calculate days between dates', () => {
      const start = '2024-01-01';
      const end = '2024-01-05';
      expect(calculateDays(start, end)).toBe(5);
    });
    
    it('should exclude weekends', () => {
      // Test implementation
    });
  });
  
  describe('isBackdate', () => {
    it('should return true for past dates', () => {
      const pastDate = '2020-01-01';
      expect(isBackdate(pastDate)).toBe(true);
    });
  });
});
```

### 2. Integration Test Example

```typescript
// tests/integration/api/leave.test.ts

import { describe, it, expect, beforeAll } from 'vitest';
import { app } from '@/server';

describe('Leave API', () => {
  let authToken: string;
  
  beforeAll(async () => {
    // Login and get token
    authToken = await loginHelper();
  });
  
  describe('POST /api/leave', () => {
    it('should create leave request', async () => {
      const response = await app.request('/api/leave', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${authToken}`
        },
        body: JSON.stringify({
          startDate: '2024-01-10',
          endDate: '2024-01-12',
          reason: 'Personal'
        })
      });
      
      expect(response.status).toBe(201);
      expect(response.json().success).toBe(true);
    });
    
    it('should reject backdate requests', async () => {
      // Test implementation
    });
  });
});
```

### 3. E2E Test Example

```typescript
// tests/e2e/leave-flow.test.ts

import { test, expect } from '@playwright/test';

test.describe('Leave Request Flow', () => {
  test('admin can submit and view leave request', async ({ page }) => {
    // 1. Login
    await page.goto('/login');
    await page.fill('[name=email]', 'admin@test.com');
    await page.fill('[name=password]', 'password');
    await page.click('button[type=submit]');
    
    // 2. Navigate to leave form
    await page.click('text=Submit Leave');
    
    // 3. Fill form
    await page.fill('[name=startDate]', '2024-01-10');
    await page.fill('[name=endDate]', '2024-01-12');
    await page.fill('[name=reason]', 'Personal leave');
    
    // 4. Submit
    await page.click('button:has-text("Submit")');
    
    // 5. Verify success
    await expect(page.locator('.success-message')).toBeVisible();
    
    // 6. Check in history
    await page.click('text=Leave History');
    await expect(page.locator('text=Personal leave')).toBeVisible();
  });
});
```

## 🚀 Performance Optimization

### 1. Database Indexing

```sql
-- Indexes for common queries
CREATE INDEX idx_leave_requests_employee ON leave_requests(employee_id);
CREATE INDEX idx_leave_requests_branch ON leave_requests(branch_id);
CREATE INDEX idx_leave_requests_status ON leave_requests(status);
CREATE INDEX idx_leave_requests_dates ON leave_requests(start_date, end_date);
CREATE INDEX idx_employees_branch ON employees(branch_id);
```

### 2. Query Optimization

```typescript
// Use select specific fields instead of *
const leaves = await db
  .select({
    id: leaveRequests.id,
    employeeName: employees.fullName,
    startDate: leaveRequests.startDate,
    status: leaveRequests.status
  })
  .from(leaveRequests)
  .leftJoin(employees, eq(leaveRequests.employeeId, employees.id));
```

### 3. Caching Strategy

```typescript
// Cache frequently accessed data
const CACHE_TTL = 60 * 5; // 5 minutes

export const getCachedBranches = async () => {
  const cached = await cache.get('branches');
  if (cached) return JSON.parse(cached);
  
  const branches = await db.select().from(branches);
  await cache.set('branches', JSON.stringify(branches), CACHE_TTL);
  
  return branches;
};
```

### 4. Lazy Loading

```svelte
<!-- Lazy load chart components -->
<script>
  import { onMount } from 'svelte';
  
  let ChartComponent;
  
  onMount(async () => {
    ChartComponent = (await import('$lib/components/charts/BarChart.svelte')).default;
  });
</script>

{#if ChartComponent}
  <svelte:component this={ChartComponent} data={chartData} />
{/if}
```

## 🔧 Configuration Files

### 1. Drizzle Config

```typescript
// drizzle.config.ts
import type { Config } from 'drizzle-kit';

export default {
  schema: './src/server/db/schema/*',
  out: './src/server/db/migrations',
  driver: 'd1',
  dbCredentials: {
    wranglerConfigPath: 'wrangler.toml',
    dbName: 'neohris-db'
  }
} satisfies Config;
```

### 2. Wrangler Config

```toml
# wrangler.toml
name = "neohris"
main = "src/server/index.ts"
compatibility_date = "2024-01-01"

[[ d1_databases ]]
binding = "DB"
database_name = "neohris-db"
database_id = "your-database-id"

[[ r2_buckets ]]
binding = "STORAGE"
bucket_name = "neohris-files"

[vars]
APP_ENV = "production"
```

## 📋 Error Handling Strategy

```typescript
// src/server/middleware/error-handler.ts

export const errorHandler = (error: Error, ctx: Context) => {
  console.error('Error:', error);
  
  // Custom error types
  if (error instanceof ValidationError) {
    return ctx.json({
      success: false,
      error: error.message,
      fields: error.fields
    }, 400);
  }
  
  if (error instanceof AuthError) {
    return ctx.json({
      success: false,
      error: 'Unauthorized'
    }, 401);
  }
  
  // Default error
  return ctx.json({
    success: false,
    error: 'Internal server error'
  }, 500);
};
```

---

**Architecture ini dirancang untuk:**
- ✅ Skalabilitas
- ✅ Maintainability
- ✅ Testability
- ✅ Performance
- ✅ Security
- ✅ Code reusability
- ✅ Developer experience

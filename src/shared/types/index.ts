// Re-export all database types
export type { 
  User, NewUser, Role 
} from '../../server/db/schema/users.schema';

export type { 
  Branch, NewBranch 
} from '../../server/db/schema/branches.schema';

export type { 
  Employee, NewEmployee, EmployeeWithLeave, Gender, EmploymentStatus 
} from '../../server/db/schema/employees.schema';

export type { 
  LeaveRequest, NewLeaveRequest, LeaveRequestWithRelations, LeaveStatus 
} from '../../server/db/schema/leave-requests.schema';

export type { 
  LeaveHistory, NewLeaveHistory, HistoryStatus 
} from '../../server/db/schema/leave-history.schema';

// API Response types
export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
  statusCode?: number;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface ErrorResponse {
  success: false;
  error: string;
  statusCode: number;
  details?: Record<string, string>;
}

// Query parameter types
export interface PaginationQuery {
  page?: number;
  limit?: number;
}

export interface FilterQuery {
  search?: string;
  isActive?: boolean;
}

export interface DateRangeQuery {
  startDate?: string;
  endDate?: string;
}

// Authentication types
export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  user: {
    id: string;
    email: string;
    role: Role;
    branch?: {
      id: string;
      name: string;
    };
  };
  token: string;
}

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
  branchId?: string;
}

// Dashboard types
export interface DailyLeaveSummary {
  date: string;
  pending: number;
  approved: number;
  rejected: number;
  total: number;
}

export interface GenderDistribution {
  male: number;
  female: number;
}

export interface EmploymentStatusDistribution {
  pkwtt: number;
  pkwt: number;
  trainee: number;
  parttime: number;
}

export interface BranchSummary {
  branchId: string;
  branchName: string;
  total: number;
  active: number;
  inactive: number;
}

export interface AdminDashboardSummary {
  recentLeaves: Array<{
    id: string;
    employeeId: string;
    employeeName: string;
    position: string;
    startDate: string;
    endDate: string;
    totalDays: number;
    status: LeaveStatus;
    submittedAt: string;
  }>;
  employeesSummary: Array<{
    employeeId: string;
    employeeName: string;
    position: string;
    leaveQuota: number;
    leaveUsed: number;
    leaveRemaining: number;
    approved: number;
    rejected: number;
    pending: number;
  }>;
  pendingLeaveCount: number;
}

export interface SuperAdminDashboardData {
  dailyLeave: DailyLeaveSummary;
  totalEmployees: {
    total: number;
    active: number;
    inactive: number;
    byGender: GenderDistribution;
    byEmploymentStatus: EmploymentStatusDistribution;
  };
  employeesByBranch: BranchSummary[];
  recentLeaveRequests: Array<{
    id: string;
    employeeName: string;
    branchName: string;
    startDate: string;
    totalDays: number;
    status: LeaveStatus;
    submittedAt: string;
  }>;
}

// Validation types
export interface ValidationError {
  field: string;
  message: string;
}

export interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
}
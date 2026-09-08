import { api } from './api';
import type { ApiResponse } from '@shared/types';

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
    status: string;
    submittedAt: string;
  }>;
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
    status: string;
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

export const dashboardService = {
  async getSuperAdminData(): Promise<ApiResponse<SuperAdminDashboardData>> {
    return api.get('/dashboard/superadmin');
  },

  async getAdminData(): Promise<ApiResponse<AdminDashboardSummary>> {
    return api.get('/dashboard/admin');
  },
};

import { api } from './api';
import type { ApiResponse, PaginatedResponse } from '@shared/types';

export type LeaveStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export interface LeaveRequest {
  id: string;
  employeeId: string;
  branchId: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
  status: LeaveStatus;
  submittedAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
  employeeName?: string;
  employeePosition?: string;
  branchName?: string;
}

export interface LeaveFilter {
  page?: number;
  limit?: number;
  search?: string;
  status?: LeaveStatus;
  branchId?: string;
  employeeId?: string;
  sortBy?: 'startDate' | 'submittedAt';
  sortOrder?: 'asc' | 'desc';
  startDate?: string;
  endDate?: string;
}

export interface CreateLeaveData {
  employeeId: string;
  startDate: string;
  endDate: string;
  reason: string;
}

export interface ApproveLeaveData {
  notes?: string;
}

export interface RejectLeaveData {
  reason: string;
}

export const leaveService = {
  async getAll(filters?: LeaveFilter): Promise<PaginatedResponse<LeaveRequest>> {
    return api.getPaginated<LeaveRequest>('/leaves', filters);
  },

  async getById(id: string): Promise<ApiResponse<LeaveRequest>> {
    return api.get(`/leaves/${id}`);
  },

  async create(data: CreateLeaveData): Promise<ApiResponse<LeaveRequest>> {
    return api.post('/leaves', data);
  },

  async approve(id: string, data?: ApproveLeaveData): Promise<ApiResponse<LeaveRequest>> {
    return api.put(`/leaves/${id}/approve`, data);
  },

  async reject(id: string, data: RejectLeaveData): Promise<ApiResponse<LeaveRequest>> {
    return api.put(`/leaves/${id}/reject`, data);
  },

  async cancel(id: string): Promise<ApiResponse<LeaveRequest>> {
    return api.put(`/leaves/${id}/cancel`);
  },

  async delete(id: string): Promise<ApiResponse<void>> {
    return api.delete(`/leaves/${id}`);
  },
};

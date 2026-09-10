import { api } from './api';
import type { ApiResponse, PaginatedResponse } from '@shared/types';

export interface Employee {
  id: string;
  branchId: string;
  employeeCode: string;
  fullName: string;
  email: string | null;
  phone: string;
  gender: 'male' | 'female';
  position: string;
  employmentStatus: 'pkwtt' | 'pkwt' | 'trainee' | 'parttime';
  joinDate: string;
  leaveQuota: number;
  leaveUsed: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  branchName?: string;
}

export interface EmployeeFilter {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
  branchId?: string;
  gender?: 'male' | 'female';
  employmentStatus?: 'pkwtt' | 'pkwt' | 'trainee' | 'parttime';
}

export interface CreateEmployeeData {
  branchId: string;
  employeeCode: string;
  fullName: string;
  email?: string;
  phone: string;
  gender: 'male' | 'female';
  position: string;
  employmentStatus: 'pkwtt' | 'pkwt' | 'trainee' | 'parttime';
  joinDate: string;
  leaveQuota?: number;
  isActive?: boolean;
}

export interface UpdateEmployeeData {
  fullName?: string;
  email?: string;
  phone?: string;
  gender?: 'male' | 'female';
  position?: string;
  employmentStatus?: 'pkwtt' | 'pkwt' | 'trainee' | 'parttime';
  joinDate?: string;
  branchId?: string;
  leaveQuota?: number;
  isActive?: boolean;
}

export const employeeService = {
  async getAll(filters?: EmployeeFilter): Promise<PaginatedResponse<Employee>> {
    return api.getPaginated<Employee>('/employees', filters);
  },

  async getById(id: string): Promise<ApiResponse<Employee>> {
    return api.get(`/employees/${id}`);
  },

  async create(data: CreateEmployeeData): Promise<ApiResponse<Employee>> {
    return api.post('/employees', data);
  },

  async update(id: string, data: UpdateEmployeeData): Promise<ApiResponse<Employee>> {
    return api.put(`/employees/${id}`, data);
  },

  async delete(id: string): Promise<ApiResponse<void>> {
    return api.delete(`/employees/${id}`);
  },

  async importCsv(file: File): Promise<ApiResponse<{ imported: number; errors: any[] }>> {
    return api.upload('/employees/import', file, { fieldName: 'file' });
  },
};

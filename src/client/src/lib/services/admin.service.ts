import { api } from './api';
import type { ApiResponse, PaginatedResponse } from '@shared/types';

export interface Admin {
  id: string;
  email: string;
  role: 'admin' | 'superadmin';
  branchId: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  branchName?: string;
}

export interface AdminFilter {
  page?: number;
  limit?: number;
  search?: string;
  branchId?: string;
  isActive?: string;
}

export interface CreateAdminData {
  email: string;
  password: string;
  role?: 'admin' | 'superadmin';
  branchId?: string;
}

export interface UpdateAdminData {
  email?: string;
  role?: 'admin' | 'superadmin';
  branchId?: string;
  isActive?: boolean;
  password?: string;
}

export const adminService = {
  async getAll(filters?: AdminFilter): Promise<PaginatedResponse<Admin>> {
    return api.getPaginated<Admin>('/admins', filters);
  },

  async getById(id: string): Promise<ApiResponse<Admin>> {
    return api.get(`/admins/${id}`);
  },

  async create(data: CreateAdminData): Promise<ApiResponse<Admin>> {
    return api.post('/admins', data);
  },

  async update(id: string, data: UpdateAdminData): Promise<ApiResponse<Admin>> {
    return api.put(`/admins/${id}`, data);
  },

  async delete(id: string): Promise<ApiResponse<void>> {
    return api.delete(`/admins/${id}`);
  },
};

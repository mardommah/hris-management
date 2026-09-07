import { api } from './api';
import type { ApiResponse, PaginatedResponse } from '@shared/types';

export interface Branch {
  id: string;
  name: string;
  code: string;
  address: string;
  phone: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  employeeCount?: number;
}

export interface BranchFilter {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
}

export interface CreateBranchData {
  name: string;
  code: string;
  address: string;
  phone: string;
}

export interface UpdateBranchData {
  name?: string;
  address?: string;
  phone?: string;
  isActive?: boolean;
}

export const branchService = {
  async getAll(filters?: BranchFilter): Promise<PaginatedResponse<Branch>> {
    return api.getPaginated<Branch>('/branches', filters);
  },

  async getById(id: string): Promise<ApiResponse<Branch>> {
    return api.get(`/branches/${id}`);
  },

  async create(data: CreateBranchData): Promise<ApiResponse<Branch>> {
    return api.post('/branches', data);
  },

  async update(id: string, data: UpdateBranchData): Promise<ApiResponse<Branch>> {
    return api.put(`/branches/${id}`, data);
  },

  async delete(id: string): Promise<ApiResponse<void>> {
    return api.delete(`/branches/${id}`);
  },

  async getActive(): Promise<ApiResponse<Branch[]>> {
    return api.get('/branches', { isActive: true, limit: 100 });
  },

  async importCsv(file: File): Promise<ApiResponse<{ imported: number; errors: any[] }>> {
    return api.upload('/branches/import', file, { fieldName: 'file' });
  },
};

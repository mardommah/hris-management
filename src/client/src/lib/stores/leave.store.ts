import { writable } from 'svelte/store';
import { leaveService, type LeaveRequest, type LeaveFilter, type LeaveStatus } from '$lib/services/leave.service';

interface LeaveState {
  items: LeaveRequest[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  loading: boolean;
  error: string | null;
  filters: LeaveFilter;
}

function createLeaveStore() {
  const { subscribe, set, update } = writable<LeaveState>({
    items: [],
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 0,
    loading: false,
    error: null,
    filters: {},
  });

  return {
    subscribe,

    async load(filters?: LeaveFilter) {
      update(s => ({ ...s, loading: true, error: null }));
      try {
        const currentFilters = { limit: 10, ...filters, ...getFilters() };
        const response = await leaveService.getAll(currentFilters);
        update(s => ({
          ...s,
          items: response.data || [],
          total: response.pagination?.total || 0,
          page: response.pagination?.page || 1,
          limit: response.pagination?.limit || 10,
          totalPages: response.pagination?.totalPages || 0,
          loading: false,
        }));
      } catch (e: any) {
        update(s => ({ ...s, loading: false, error: e.message || 'Gagal memuat data cuti' }));
      }
    },

    async approve(id: string, notes?: string) {
      const response = await leaveService.approve(id, { notes });
      await this.load();
      return response;
    },

    async reject(id: string, reason: string) {
      const response = await leaveService.reject(id, { reason });
      await this.load();
      return response;
    },

    async cancel(id: string) {
      const response = await leaveService.cancel(id);
      await this.load();
      return response;
    },

    async remove(id: string) {
      const response = await leaveService.delete(id);
      await this.load();
      return response;
    },

    setPage(page: number) {
      update(s => ({ ...s, filters: { ...s.filters, page } }));
      this.load();
    },

    setStatus(status: LeaveStatus | undefined) {
      update(s => ({ ...s, filters: { ...s.filters, status, page: 1 } }));
      this.load();
    },

    setFilters(filters: LeaveFilter) {
      update(s => ({ ...s, filters: { ...filters, page: 1 } }));
      this.load();
    },

    reset() {
      set({
        items: [],
        total: 0,
        page: 1,
        limit: 10,
        totalPages: 0,
        loading: false,
        error: null,
        filters: {},
      });
    },
  };

  function getFilters(): LeaveFilter {
    let filters: LeaveFilter = {};
    const unsub = subscribe(s => { filters = { ...s.filters, limit: s.limit }; });
    unsub();
    return filters;
  }
}

export const leaveStore = createLeaveStore();

import { writable } from 'svelte/store';
import { adminService, type Admin, type AdminFilter } from '$lib/services/admin.service';

interface AdminState {
  items: Admin[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  loading: boolean;
  error: string | null;
  filters: AdminFilter;
}

function createAdminStore() {
  const { subscribe, set, update } = writable<AdminState>({
    items: [],
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 0,
    loading: false,
    error: null,
    filters: {},
  });

  let currentFilters: AdminFilter = {};

  function mergeFilters(): AdminFilter {
    const s = { limit: 10 };
    const unsub = subscribe(state => {
      Object.assign(s, { limit: state.limit, ...state.filters });
    });
    unsub();
    return s;
  }

  return {
    subscribe,

    async load() {
      update(s => ({ ...s, loading: true, error: null }));
      try {
        const params = mergeFilters();
        const response = await adminService.getAll(params);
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
        update(s => ({ ...s, loading: false, error: e.message || 'Gagal memuat data admin' }));
      }
    },

    async create(data: any) {
      const response = await adminService.create(data);
      await this.load();
      return response;
    },

    async updateAdmin(id: string, data: any) {
      const response = await adminService.update(id, data);
      await this.load();
      return response;
    },

    async remove(id: string) {
      const response = await adminService.delete(id);
      await this.load();
      return response;
    },

    setPage(page: number) {
      update(s => ({ ...s, filters: { ...s.filters, page } }));
      this.load();
    },

    setFilters(filters: AdminFilter) {
      currentFilters = { ...filters, page: 1 };
      update(s => ({ ...s, filters: currentFilters }));
      this.load();
    },

    reset() {
      currentFilters = {};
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
}

export const adminStore = createAdminStore();

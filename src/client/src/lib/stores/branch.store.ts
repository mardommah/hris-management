import { writable } from 'svelte/store';
import { branchService, type Branch, type BranchFilter } from '$lib/services/branch.service';

interface BranchState {
  items: Branch[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  loading: boolean;
  error: string | null;
  filters: BranchFilter;
}

function createBranchStore() {
  const { subscribe, set, update } = writable<BranchState>({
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

    async load(filters?: BranchFilter) {
      update(s => ({ ...s, loading: true, error: null }));
      try {
        const currentFilters = { limit: 10, ...filters, ...getFilters() };
        const response = await branchService.getAll(currentFilters);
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
        update(s => ({ ...s, loading: false, error: e.message || 'Gagal memuat data cabang' }));
      }
    },

    async create(data: any) {
      const response = await branchService.create(data);
      await this.load();
      return response;
    },

    async update(id: string, data: any) {
      const response = await branchService.update(id, data);
      await this.load();
      return response;
    },

    async remove(id: string) {
      const response = await branchService.delete(id);
      await this.load();
      return response;
    },

    async importCsv(file: File) {
      update(s => ({ ...s, loading: true, error: null }));
      try {
        const response = await branchService.importCsv(file);
        await this.load();
        return response;
      } catch (e: any) {
        update(s => ({ ...s, loading: false, error: e.message || 'Gagal import data cabang' }));
        throw e;
      }
    },

    setPage(page: number) {
      update(s => ({ ...s, filters: { ...s.filters, page } }));
      this.load();
    },

    setFilters(filters: BranchFilter) {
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

  function getFilters(): BranchFilter {
    let filters: BranchFilter = {};
    const unsub = subscribe(s => { filters = { ...s.filters, limit: s.limit }; });
    unsub();
    return filters;
  }
}

export const branchStore = createBranchStore();

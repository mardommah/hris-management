import { writable, derived } from 'svelte/store';
import { employeeService, type Employee, type EmployeeFilter } from '$lib/services/employee.service';

interface EmployeeState {
  items: Employee[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  loading: boolean;
  error: string | null;
  filters: EmployeeFilter;
}

function createEmployeeStore() {
  const { subscribe, set, update } = writable<EmployeeState>({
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

    async load(filters?: EmployeeFilter) {
      update(s => ({ ...s, loading: true, error: null }));
      console.log('[EmployeeStore] Loading employees with filters:', filters);
      try {
        const currentFilters = { limit: 10, ...filters, ...getFilters() };
        console.log('[EmployeeStore] Current filters:', currentFilters);
        const response = await employeeService.getAll(currentFilters);
        console.log('[EmployeeStore] Response:', response);
        update(s => ({
          ...s,
          items: response.data || [],
          total: response.pagination?.total || 0,
          page: response.pagination?.page || 1,
          limit: response.pagination?.limit || 10,
          totalPages: response.pagination?.totalPages || 0,
          loading: false,
        }));
        console.log('[EmployeeStore] Loaded', response.data?.length || 0, 'employees');
      } catch (e: any) {
        console.error('[EmployeeStore] Error loading employees:', e);
        update(s => ({ ...s, loading: false, error: e.message || 'Gagal memuat data karyawan' }));
      }
    },

    async create(data: any) {
      const response = await employeeService.create(data);
      await this.load();
      return response;
    },

    async update(id: string, data: any) {
      const response = await employeeService.update(id, data);
      await this.load();
      return response;
    },

    async remove(id: string) {
      const response = await employeeService.delete(id);
      await this.load();
      return response;
    },

    async importCsv(file: File) {
      update(s => ({ ...s, loading: true, error: null }));
      try {
        const response = await employeeService.importCsv(file);
        await this.load();
        return response;
      } catch (e: any) {
        update(s => ({ ...s, loading: false, error: e.message || 'Gagal import data karyawan' }));
        throw e;
      }
    },

    setPage(page: number) {
      update(s => ({ ...s, filters: { ...s.filters, page } }));
      this.load();
    },

    setFilters(filters: EmployeeFilter) {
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

  function getFilters(): EmployeeFilter {
    let filters: EmployeeFilter = {};
    const unsub = subscribe(s => { filters = { ...s.filters, limit: s.limit }; });
    unsub();
    return filters;
  }
}

export const employeeStore = createEmployeeStore();

<script lang="ts">
  import { adminStore } from '$lib/stores/admin.store';
  import { branchService, type Branch } from '$lib/services/branch.service';
  import { authStore } from '$lib/stores/auth.store';
  import { toast } from '$lib/stores/toast.store';
  import Card from '$lib/components/ui/Card.svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import Input from '$lib/components/ui/Input.svelte';
  import Spinner from '$lib/components/ui/Spinner.svelte';
  import StatusBadge from '$lib/components/ui/StatusBadge.svelte';
  import Modal from '$lib/components/ui/Modal.svelte';
  import FilterModal from '$lib/components/ui/FilterModal.svelte';
  import Pagination from '$lib/components/ui/Pagination.svelte';
  import type { Admin } from '$lib/services/admin.service';
  import { goto } from '$app/navigation';

  let showModal = $state(false);
  let showFilterModal = $state(false);
  let editingAdmin = $state<Admin | null>(null);
  let search = $state('');

  function formatDate(dateStr: string): string {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  }
  let activeFilters = $state<Record<string, any>>({});
  let branches = $state<Branch[]>([]);

  let filterConfig = $derived([
    { key: 'branchId', label: 'Cabang', type: 'select' as const, options: branches.map(b => ({ value: b.id, label: b.name })) },
    { key: 'isActive', label: 'Status', type: 'select' as const, options: [
      { value: 'true', label: 'Aktif' },
      { value: 'false', label: 'Tidak Aktif' },
    ]},
  ]);

  let form = $state({
    email: '',
    password: '',
    role: 'admin' as 'admin' | 'superadmin',
    branchId: '',
  });

  const roleLabels: Record<string, string> = {
    superadmin: 'Super Admin',
    admin: 'Admin',
  };

  let loaded = false;

  $effect(() => {
    if ($authStore.user && $authStore.user.role !== 'superadmin') {
      toast.error('Hanya superadmin yang dapat mengakses halaman ini');
      goto('/dashboard', { replaceState: true });
    } else if ($authStore.user?.role === 'superadmin' && !loaded) {
      loaded = true;
      adminStore.load();
      branchService.getAllUnpaginated()
        .then(list => { branches = list; })
        .catch((e: any) => toast.error(e?.message || 'Gagal memuat data cabang'));
    }
  });

  function openCreate() {
    editingAdmin = null;
    form = { email: '', password: '', role: 'admin', branchId: '' };
    showModal = true;
  }

  function openEdit(admin: Admin) {
    editingAdmin = admin;
    form = {
      email: admin.email,
      password: '',
      role: admin.role,
      branchId: admin.branchId || '',
    };
    showModal = true;
  }

  async function handleSubmit(e: Event) {
    e.preventDefault();
    try {
      if (editingAdmin) {
        const updateData: any = {
          email: form.email,
          role: form.role,
          branchId: form.branchId || undefined,
        };
        if (form.password) updateData.password = form.password;
        await adminStore.updateAdmin(editingAdmin.id, updateData);
        toast.success('Admin berhasil diupdate');
      } else {
        await adminStore.create({
          email: form.email,
          password: form.password,
          role: form.role,
          branchId: form.branchId || undefined,
        });
        toast.success('Admin berhasil dibuat');
      }
      showModal = false;
    } catch (e: any) {
      toast.error(e.message || 'Terjadi kesalahan');
    }
  }

  async function handleDelete(admin: Admin) {
    if (!confirm(`Hapus admin "${admin.email}"?`)) return;

    try {
      await adminStore.remove(admin.id);
      toast.success('Admin berhasil dihapus');
    } catch (e: any) {
      // Account still referenced by branches/leave audit trail - offer deactivation instead
      if (e?.data?.code === 'HAS_REFERENCES') {
        if (confirm(`${e.message}\n\nNonaktifkan akun "${admin.email}" sekarang?`)) {
          try {
            await adminStore.updateAdmin(admin.id, { isActive: false });
            toast.success('Admin berhasil dinonaktifkan');
          } catch (err: any) {
            toast.error(err.message || 'Gagal menonaktifkan admin');
          }
        }
        return;
      }
      toast.error(e.message || 'Gagal menghapus admin');
    }
  }

  function handleSearch() {
    adminStore.setFilters({ search, ...activeFilters });
  }

  function handleApplyFilter(values: Record<string, any>) {
    activeFilters = {
      branchId: values.branchId || undefined,
      isActive: values.isActive || undefined,
    };
    adminStore.setFilters({ search, ...activeFilters });
  }

  function handleResetFilter() {
    activeFilters = {};
    adminStore.setFilters({ search: search || undefined });
  }
</script>

<div class="space-y-6">
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
    <div>
      <h1 class="text-2xl font-bold text-gray-900">Manajemen Admin</h1>
      <p class="text-sm text-gray-500 mt-1">Kelola akun admin dan superadmin</p>
    </div>
    <div class="w-fit">
      <Button onclick={openCreate}>Tambah Admin</Button>
    </div>
  </div>

  <!-- Search & Filter -->
  <Card>
    <div class="flex flex-col sm:flex-row sm:items-stretch sm:justify-end gap-3">
      <div class="w-full sm:w-80">
        <Input
          placeholder="Cari email..."
          value={search}
          oninput={(e) => {
            search = (e.target as HTMLInputElement).value;
          }}
        />
      </div>
      <div class="flex justify-end gap-2">
        <Button onclick={handleSearch}>
          <svg class="h-4 w-4 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          Cari
        </Button>
        <Button variant="secondary" onclick={() => showFilterModal = true}>
          <svg class="h-4 w-4 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
          </svg>
          Filter
          {#if Object.keys(activeFilters).length > 0}
            <span class="ml-1 bg-primary-500 text-white text-xs rounded-full px-1.5 py-0.5">{Object.keys(activeFilters).length}</span>
          {/if}
        </Button>
      </div>
    </div>
  </Card>

  <!-- Table -->
  <Card>
    {#if $adminStore.loading}
      <div class="p-12 flex justify-center">
        <Spinner />
      </div>
    {:else if $adminStore.items.length === 0}
      <div class="p-12 text-center">
        <svg class="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
        <h3 class="mt-2 text-sm font-medium text-gray-900">Tidak ada data admin</h3>
        <p class="mt-1 text-sm text-gray-500">
          {#if search || Object.keys(activeFilters).length > 0}
            Tidak ada admin yang cocok dengan filter yang dipilih.
          {:else}
            Belum ada akun admin yang dibuat.
          {/if}
        </p>
        {#if !search && Object.keys(activeFilters).length === 0}
          <div class="mt-6">
            <Button onclick={openCreate}>Tambah Admin</Button>
          </div>
        {/if}
      </div>
    {:else}
      <div class="overflow-x-auto">
        <table class="min-w-full divide-y divide-gray-200">
          <thead class="bg-gray-50">
            <tr>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Email</th>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Role</th>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Cabang</th>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Dibuat</th>
              <th class="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Aksi</th>
            </tr>
          </thead>
          <tbody class="bg-white divide-y divide-gray-200">
            {#each $adminStore.items as admin}
              <tr class="hover:bg-gray-50">
                <td class="px-6 py-4 whitespace-nowrap">
                  <div class="text-sm font-medium text-gray-900">{admin.email}</div>
                </td>
                <td class="px-6 py-4 whitespace-nowrap">
                  <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium
                    {admin.role === 'superadmin' ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'}">
                    {roleLabels[admin.role] || admin.role}
                  </span>
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {admin.branchName || '-'}
                </td>
                <td class="px-6 py-4 whitespace-nowrap">
                  <StatusBadge status={admin.isActive ? 'active' : 'inactive'} />
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {formatDate(admin.createdAt)}
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                  <button
                    class="text-primary-600 hover:text-primary-900 mr-3"
                    onclick={() => openEdit(admin)}
                  >
                    Edit
                  </button>
                  <button
                    class="text-red-600 hover:text-red-900"
                    onclick={() => handleDelete(admin)}
                  >
                    Hapus
                  </button>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>

      <Pagination
        page={$adminStore.page}
        totalPages={$adminStore.totalPages}
        total={$adminStore.total}
        onPageChange={(p) => adminStore.setPage(p)}
      />
    {/if}
  </Card>
</div>

<Modal open={showModal} title={editingAdmin ? 'Edit Admin' : 'Tambah Admin'} onClose={() => showModal = false}>
  <form onsubmit={handleSubmit} class="space-y-4">
    <Input label="Email" type="email" bind:value={form.email} required />
    <Input
      label={editingAdmin ? 'Password Baru (kosongkan jika tidak diubah)' : 'Password'}
      type="password"
      bind:value={form.password}
      required={!editingAdmin}
    />

    <div>
      <label class="block text-sm font-medium text-gray-700 mb-1">Role</label>
      <select
        class="block w-full rounded-lg border border-gray-300 px-4 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
        bind:value={form.role}
      >
        <option value="admin">Admin</option>
        <option value="superadmin">Super Admin</option>
      </select>
    </div>

    <div>
      <label class="block text-sm font-medium text-gray-700 mb-1">Cabang (opsional)</label>
      <select
        class="block w-full rounded-lg border border-gray-300 px-4 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
        bind:value={form.branchId}
      >
        <option value="">Tanpa Cabang</option>
        {#each branches as branch}
          <option value={branch.id}>{branch.name}</option>
        {/each}
      </select>
    </div>

    <div class="flex justify-end gap-3 pt-2">
      <Button type="button" variant="secondary" onclick={() => showModal = false}>Batal</Button>
      <Button type="submit">{editingAdmin ? 'Simpan' : 'Buat'}</Button>
    </div>
  </form>
</Modal>

<FilterModal
  bind:open={showFilterModal}
  title="Filter Admin"
  filters={filterConfig}
  onApply={handleApplyFilter}
  onReset={handleResetFilter}
  onClose={() => showFilterModal = false}
/>

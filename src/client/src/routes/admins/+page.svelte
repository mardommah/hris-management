<script lang="ts">
  import { adminStore } from '$lib/stores/admin.store';
  import { branchStore } from '$lib/stores/branch.store';
  import { toast } from '$lib/stores/toast.store';
  import Card from '$lib/components/ui/Card.svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import Input from '$lib/components/ui/Input.svelte';
  import Spinner from '$lib/components/ui/Spinner.svelte';
  import StatusBadge from '$lib/components/ui/StatusBadge.svelte';
  import Modal from '$lib/components/ui/Modal.svelte';
  import Pagination from '$lib/components/ui/Pagination.svelte';
  import type { Admin } from '$lib/services/admin.service';
  import { onMount } from 'svelte';

  let showModal = $state(false);
  let editingAdmin = $state<Admin | null>(null);
  let search = $state('');
  let filterBranch = $state('');
  let filterIsActive = $state('');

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

  onMount(() => {
    adminStore.load();
    branchStore.load({ limit: 100 });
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
    if (confirm(`Hapus admin "${admin.email}"?`)) {
      try {
        await adminStore.remove(admin.id);
        toast.success('Admin berhasil dihapus');
      } catch (e: any) {
        toast.error(e.message || 'Gagal menghapus admin');
      }
    }
  }

  function handleFilterChange() {
    adminStore.setFilters({ search, branchId: filterBranch, isActive: filterIsActive });
  }

  function resetFilter() {
    search = '';
    filterBranch = '';
    filterIsActive = '';
    adminStore.setFilters({ search: undefined, branchId: undefined, isActive: undefined });
  }
</script>

<div class="space-y-6">
  <div class="flex items-center justify-between">
    <div>
      <h1 class="text-2xl font-bold text-gray-900">Manajemen Admin</h1>
      <p class="text-sm text-gray-500 mt-1">Kelola akun admin dan superadmin</p>
    </div>
    <Button onclick={openCreate}>Tambah Admin</Button>
  </div>

  <Card>
    <div class="p-4 border-b border-gray-200">
      <div class="flex flex-col sm:flex-row gap-3">
        <div class="flex-1">
          <Input
            placeholder="Cari email..."
            value={search}
            oninput={(e) => {
              search = (e.target as HTMLInputElement).value;
            }}
          />
        </div>
        <div class="w-full sm:w-48">
          <select
            class="block w-full rounded-lg border border-gray-300 px-4 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
            bind:value={filterBranch}
          >
            <option value="">Semua Cabang</option>
            {#each $branchStore.items as branch}
              <option value={branch.id}>{branch.name}</option>
            {/each}
          </select>
        </div>
        <div class="w-full sm:w-40">
          <select
            class="block w-full rounded-lg border border-gray-300 px-4 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
            bind:value={filterIsActive}
          >
            <option value="">Semua Status</option>
            <option value="true">Aktif</option>
            <option value="false">Tidak Aktif</option>
          </select>
        </div>
        <Button onclick={handleFilterChange}>
          <svg class="h-4 w-4 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          Cari
        </Button>
        <Button variant="secondary" onclick={resetFilter}>
          <svg class="h-4 w-4 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Reset
        </Button>
      </div>
    </div>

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
          {#if search || filterBranch || filterIsActive}
            Tidak ada admin yang cocok dengan filter yang dipilih.
          {:else}
            Belum ada akun admin yang dibuat.
          {/if}
        </p>
        {#if !search && !filterBranch && !filterIsActive}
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
                  {new Date(admin.createdAt).toLocaleDateString('id-ID')}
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
        {#each $branchStore.items as branch}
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

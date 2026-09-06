<script lang="ts">
  import { employeeStore } from '$lib/stores/employee.store';
  import { branchStore } from '$lib/stores/branch.store';
  import Card from '$lib/components/ui/Card.svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import Input from '$lib/components/ui/Input.svelte';
  import Spinner from '$lib/components/ui/Spinner.svelte';
  import StatusBadge from '$lib/components/ui/StatusBadge.svelte';
  import Modal from '$lib/components/ui/Modal.svelte';
  import Pagination from '$lib/components/ui/Pagination.svelte';
  import type { Employee } from '$lib/services/employee.service';
  import { onMount } from 'svelte';

  let showModal = $state(false);
  let editingEmployee = $state<Employee | null>(null);
  let search = $state('');
  let filterStatus = $state('');
  let filterBranch = $state('');

  let form = $state({
    branchId: '',
    employeeCode: '',
    fullName: '',
    email: '',
    phone: '',
    gender: 'male' as 'male' | 'female',
    position: '',
    employmentStatus: 'permanent' as 'permanent' | 'contract' | 'internship',
    joinDate: '',
    leaveQuota: 12,
  });

  onMount(() => {
    employeeStore.load();
    branchStore.load({ limit: 100 });
  });

  function openCreate() {
    editingEmployee = null;
    form = {
      branchId: '',
      employeeCode: '',
      fullName: '',
      email: '',
      phone: '',
      gender: 'male',
      position: '',
      employmentStatus: 'permanent',
      joinDate: new Date().toISOString().split('T')[0],
      leaveQuota: 12,
    };
    showModal = true;
  }

  function openEdit(emp: Employee) {
    editingEmployee = emp;
    form = {
      branchId: emp.branchId,
      employeeCode: emp.employeeCode,
      fullName: emp.fullName,
      email: emp.email,
      phone: emp.phone,
      gender: emp.gender,
      position: emp.position,
      employmentStatus: emp.employmentStatus,
      joinDate: emp.joinDate.split('T')[0],
      leaveQuota: emp.leaveQuota,
    };
    showModal = true;
  }

  async function handleSubmit(e: Event) {
    e.preventDefault();
    try {
      if (editingEmployee) {
        await employeeStore.update(editingEmployee.id, form);
      } else {
        await employeeStore.create(form);
      }
      showModal = false;
    } catch (err: any) {
      alert(err.message || 'Gagal menyimpan data');
    }
  }

  async function handleDelete(id: string) {
    if (confirm('Yakin ingin menghapus karyawan ini?')) {
      await employeeStore.remove(id);
    }
  }

  function handleSearch() {
    employeeStore.setFilters({
      search,
      isActive: filterStatus === '' ? undefined : filterStatus === 'active',
      branchId: filterBranch || undefined,
    });
  }

  let headers = [
    { key: 'employeeCode', label: 'Kode' },
    { key: 'fullName', label: 'Nama' },
    { key: 'email', label: 'Email' },
    { key: 'position', label: 'Posisi' },
    { key: 'gender', label: 'Gender' },
    { key: 'employmentStatus', label: 'Status' },
    { key: 'isActive', label: 'Aktif' },
    { key: 'actions', label: 'Aksi', className: 'text-right' },
  ];
</script>

<svelte:head>
  <title>Karyawan - NeoHRIS</title>
</svelte:head>

<div class="space-y-6">
  <div class="flex items-center justify-between">
    <div>
      <h1 class="text-2xl font-bold text-gray-900">Karyawan</h1>
      <p class="text-gray-600">Kelola data karyawan</p>
    </div>
    <Button onclick={openCreate}>+ Tambah Karyawan</Button>
  </div>

  <!-- Filters -->
  <Card>
    <div class="flex flex-wrap gap-4 items-end">
      <div class="flex-1 min-w-[200px]">
        <Input
          placeholder="Cari nama, email, kode..."
          bind:value={search}
          onblur={handleSearch}
        />
      </div>
      <div class="w-48">
        <select
          class="block w-full rounded-lg border border-gray-300 px-4 py-2 text-base focus:outline-none focus:ring-2 focus:ring-primary-500"
          bind:value={filterStatus}
          onchange={handleSearch}
        >
          <option value="">Semua Status</option>
          <option value="active">Aktif</option>
          <option value="inactive">Nonaktif</option>
        </select>
      </div>
      <div class="w-48">
        <select
          class="block w-full rounded-lg border border-gray-300 px-4 py-2 text-base focus:outline-none focus:ring-2 focus:ring-primary-500"
          bind:value={filterBranch}
          onchange={handleSearch}
        >
          <option value="">Semua Cabang</option>
          {#each $branchStore.items as branch}
            <option value={branch.id}>{branch.name}</option>
          {/each}
        </select>
      </div>
    </div>
  </Card>

  <!-- Table -->
  <Card>
    {#if $employeeStore.loading}
      <Spinner loading={true} />
    {:else}
      <div class="overflow-x-auto">
        <table class="min-w-full divide-y divide-gray-200">
          <thead class="bg-gray-50">
            <tr>
              {#each headers as h}
                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase {h.className || ''}">{h.label}</th>
              {/each}
            </tr>
          </thead>
          <tbody class="bg-white divide-y divide-gray-200">
            {#if $employeeStore.items.length === 0}
              <tr>
                <td colspan={headers.length} class="px-6 py-12 text-center text-sm text-gray-500">
                  Tidak ada data karyawan
                </td>
              </tr>
            {:else}
              {#each $employeeStore.items as emp}
                <tr class="hover:bg-gray-50">
                  <td class="px-6 py-4 text-sm font-mono text-gray-900">{emp.employeeCode}</td>
                  <td class="px-6 py-4 text-sm text-gray-900">{emp.fullName}</td>
                  <td class="px-6 py-4 text-sm text-gray-900">{emp.email}</td>
                  <td class="px-6 py-4 text-sm text-gray-900">{emp.position}</td>
                  <td class="px-6 py-4 text-sm text-gray-900">{emp.gender === 'male' ? 'Laki-laki' : 'Perempuan'}</td>
                  <td class="px-6 py-4 text-sm text-gray-900 capitalize">{emp.employmentStatus}</td>
                  <td class="px-6 py-4">
                    <StatusBadge status={emp.isActive ? 'active' : 'inactive'} />
                  </td>
                  <td class="px-6 py-4 text-right text-sm space-x-2">
                    <button class="text-primary-600 hover:text-primary-800" onclick={() => openEdit(emp)}>Edit</button>
                    <button class="text-red-600 hover:text-red-800" onclick={() => handleDelete(emp.id)}>Hapus</button>
                  </td>
                </tr>
              {/each}
            {/if}
          </tbody>
        </table>
      </div>

      <Pagination
        page={$employeeStore.page}
        totalPages={$employeeStore.totalPages}
        total={$employeeStore.total}
        onPageChange={(p) => employeeStore.setPage(p)}
      />
    {/if}
  </Card>
</div>

<!-- Create/Edit Modal -->
<Modal open={showModal} title={editingEmployee ? 'Edit Karyawan' : 'Tambah Karyawan'} size="lg" onClose={() => showModal = false}>
  <form onsubmit={handleSubmit} class="space-y-4">
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <Input label="Kode Karyawan" bind:value={form.employeeCode} required disabled={!!editingEmployee} placeholder="ABC123" />
      <Input label="Nama Lengkap" bind:value={form.fullName} required />
      <Input label="Email" type="email" bind:value={form.email} required />
      <Input label="Telepon" bind:value={form.phone} required />
      <div>
        <label class="block text-sm font-medium text-gray-700 mb-1">Gender</label>
        <select class="block w-full rounded-lg border border-gray-300 px-4 py-2" bind:value={form.gender}>
          <option value="male">Laki-laki</option>
          <option value="female">Perempuan</option>
        </select>
      </div>
      <Input label="Posisi" bind:value={form.position} required />
      <div>
        <label class="block text-sm font-medium text-gray-700 mb-1">Status Karyawan</label>
        <select class="block w-full rounded-lg border border-gray-300 px-4 py-2" bind:value={form.employmentStatus}>
          <option value="permanent">Permanent</option>
          <option value="contract">Contract</option>
          <option value="internship">Internship</option>
        </select>
      </div>
      <Input label="Tanggal Masuk" type="date" bind:value={form.joinDate} required />
      <div>
        <label class="block text-sm font-medium text-gray-700 mb-1">Cabang</label>
        <select class="block w-full rounded-lg border border-gray-300 px-4 py-2" bind:value={form.branchId} required>
          <option value="">Pilih Cabang</option>
          {#each $branchStore.items as branch}
            <option value={branch.id}>{branch.name}</option>
          {/each}
        </select>
      </div>
      <Input label="Kuota Cuti" type="number" bind:value={form.leaveQuota} required />
    </div>
    <div class="flex justify-end gap-3 pt-4 border-t">
      <Button variant="secondary" onclick={() => showModal = false}>Batal</Button>
      <Button type="submit">{editingEmployee ? 'Simpan' : 'Tambah'}</Button>
    </div>
  </form>
</Modal>

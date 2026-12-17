<script lang="ts">
  import { employeeStore } from '$lib/stores/employee.store';
  import { branchService, type Branch } from '$lib/services/branch.service';
  import { toast } from '$lib/stores/toast.store';
  import { isSuperAdmin, isAdmin, userBranchId } from '$lib/stores/auth.store';
  import Card from '$lib/components/ui/Card.svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import Input from '$lib/components/ui/Input.svelte';
  import Spinner from '$lib/components/ui/Spinner.svelte';
  import StatusBadge from '$lib/components/ui/StatusBadge.svelte';
  import Modal from '$lib/components/ui/Modal.svelte';
  import FilterModal from '$lib/components/ui/FilterModal.svelte';
  import Pagination from '$lib/components/ui/Pagination.svelte';
  import DateInput from '$lib/components/ui/DateInput.svelte';
  import CsvImportModal from '$lib/components/ui/CsvImportModal.svelte';
  import SearchableSelect from '$lib/components/ui/SearchableSelect.svelte';
  import type { Employee } from '$lib/services/employee.service';
  import { onMount } from 'svelte';

  let showModal = $state(false);
  let showImportModal = $state(false);
  let showFilterModal = $state(false);
  let editingEmployee = $state<Employee | null>(null);
  let search = $state('');
  let activeFilters = $state<Record<string, any>>({});

  let genderOptions = [
    { value: 'male', label: 'Laki-laki' },
    { value: 'female', label: 'Perempuan' },
  ];

  let employmentStatusOptions = [
    { value: 'pkwtt', label: 'PKWTT' },
    { value: 'pkwt', label: 'PKWT' },
    { value: 'trainee', label: 'Trainee' },
    { value: 'parttime', label: 'Part Time' },
  ];

  let branches = $state<Branch[]>([]);
  let branchOptions = $derived(
    branches.map(b => ({ value: b.id, label: b.name, description: b.code }))
  );

  let filterConfig = $derived([
    { key: 'isActive', label: 'Status', type: 'select' as const, options: [
      { value: 'true', label: 'Aktif' },
      { value: 'false', label: 'Nonaktif' },
    ]},
    ...($isAdmin ? [] : [
      { key: 'branchId', label: 'Cabang', type: 'select' as const, options: branches.map(b => ({ value: b.id, label: b.name })) },
    ]),
  ]);

  let form = $state({
    branchId: '',
    employeeCode: '',
    fullName: '',
    email: '',
    phone: '',
    gender: 'male' as 'male' | 'female',
    position: '',
    employmentStatus: 'pkwtt' as 'pkwtt' | 'pkwt' | 'trainee' | 'parttime',
    joinDate: '',
    leaveQuota: 12,
    isActive: true,
  });

  onMount(() => {
    employeeStore.load();
    if (!$isAdmin) {
      branchService.getAllUnpaginated()
        .then(list => { branches = list; })
        .catch((e: any) => toast.error(e?.message || 'Gagal memuat data cabang'));
    }
  });

  function openCreate() {
    editingEmployee = null;
    form = {
      branchId: $isAdmin && $userBranchId ? $userBranchId : '',
      employeeCode: '',
      fullName: '',
      email: '',
      phone: '',
      gender: 'male',
      position: '',
      employmentStatus: 'pkwtt',
      joinDate: new Date().toISOString().split('T')[0],
      leaveQuota: 12,
      isActive: true,
    };
    showModal = true;
  }

  function openEdit(emp: Employee) {
    editingEmployee = emp;
    form = {
      branchId: emp.branchId,
      employeeCode: emp.employeeCode,
      fullName: emp.fullName,
      email: emp.email || '',
      phone: emp.phone,
      gender: emp.gender,
      position: emp.position,
      employmentStatus: emp.employmentStatus as any,
      joinDate: emp.joinDate.split('T')[0],
      leaveQuota: emp.leaveQuota,
      isActive: emp.isActive,
    };
    showModal = true;
  }

  async function handleSubmit(e: Event) {
    e.preventDefault();
    try {
      if (editingEmployee) {
        await employeeStore.update(editingEmployee.id, form);
        toast.success('Karyawan berhasil diupdate');
      } else {
        await employeeStore.create(form);
        toast.success('Karyawan berhasil dibuat');
      }
      showModal = false;
    } catch (err: any) {
      toast.error(err.message || 'Gagal menyimpan data');
    }
  }

  async function handleDelete(id: string) {
    if (confirm('Yakin ingin menghapus karyawan ini?')) {
      try {
        await employeeStore.remove(id);
        toast.success('Karyawan berhasil dihapus');
      } catch (err: any) {
        toast.error(err.message || 'Gagal menghapus karyawan');
      }
    }
  }

  function handleSearch() {
    employeeStore.setFilters({
      search,
      ...activeFilters,
    });
  }

  function handleApplyFilter(values: Record<string, any>) {
    activeFilters = {
      isActive: values.isActive === 'true' ? true : values.isActive === 'false' ? false : undefined,
      branchId: values.branchId || undefined,
    };
    employeeStore.setFilters({
      search,
      ...activeFilters,
    });
  }

  function handleResetFilter() {
    activeFilters = {};
    employeeStore.setFilters({
      search: search || undefined,
    });
  }

  function formatDate(value: string): string {
    const d = new Date(value);
    if (isNaN(d.getTime())) return '-';
    return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  // Masa kerja: selisih kalender dari tanggal masuk sampai hari ini (tahun/bulan/hari)
  function formatTenure(value: string): string {
    const start = new Date(value);
    if (isNaN(start.getTime())) return '-';
    const now = new Date();
    start.setHours(0, 0, 0, 0);
    now.setHours(0, 0, 0, 0);
    if (start > now) return '-';

    let years = now.getFullYear() - start.getFullYear();
    let months = now.getMonth() - start.getMonth();
    let days = now.getDate() - start.getDate();

    if (days < 0) {
      months -= 1;
      // jumlah hari di bulan sebelum bulan sekarang
      days += new Date(now.getFullYear(), now.getMonth(), 0).getDate();
    }
    if (months < 0) {
      years -= 1;
      months += 12;
    }

    const parts: string[] = [];
    if (years > 0) parts.push(`${years} Tahun`);
    if (months > 0) parts.push(`${months} Bulan`);
    if (days > 0 || parts.length === 0) parts.push(`${days} Hari`);
    return parts.join(' ');
  }

  let headers = [
    { key: 'employeeCode', label: 'NIK' },
    { key: 'fullName', label: 'Nama' },
    { key: 'branchName', label: 'Cabang' },
    { key: 'position', label: 'Posisi' },
    { key: 'joinDate', label: 'Tgl Masuk' },
    { key: 'tenure', label: 'Masa Kerja' },
    { key: 'leaveRemaining', label: 'Sisa Cuti' },
    { key: 'employmentStatus', label: 'Status' },
    { key: 'isActive', label: 'Aktif' },
    { key: 'actions', label: 'Aksi', className: 'text-right' },
  ];
</script>

<svelte:head>
  <title>Karyawan - SKAGE HRIS</title>
</svelte:head>

<div class="space-y-6">
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
    <div>
      <h1 class="text-2xl font-bold text-gray-900">Karyawan</h1>
      <p class="text-gray-600">Kelola data karyawan</p>
    </div>
    <div class="w-fit">
      <div class="flex gap-2">
        {#if $isSuperAdmin}
          <Button variant="secondary" onclick={() => showImportModal = true}>
            <svg class="h-4 w-4 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
            Import CSV
          </Button>
          <Button onclick={openCreate}>+ Tambah</Button>
        {/if}
      </div>
    </div>
  </div>

  <!-- Search & Filter -->
  <Card>
    <div class="flex flex-col sm:flex-row sm:items-stretch sm:justify-end gap-3">
      <div class="w-full sm:w-80">
        <Input
          placeholder="Cari nama, email, kode, cabang..."
          bind:value={search}
          onblur={handleSearch}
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
                  <td class="px-6 py-4 text-sm text-gray-900">{emp.branchName || '-'}</td>
                  <td class="px-6 py-4 text-sm text-gray-900">{emp.position}</td>
                  <td class="px-6 py-4 text-sm text-gray-900 whitespace-nowrap">{formatDate(emp.joinDate)}</td>
                  <td class="px-6 py-4 text-sm text-gray-900 whitespace-nowrap">{formatTenure(emp.joinDate)}</td>
                  <td class="px-6 py-4 text-sm text-gray-900 whitespace-nowrap">
                    <span class="font-medium">{Math.max(emp.leaveQuota - emp.leaveUsed, 0)}</span>
                    <span class="text-gray-400"> / {emp.leaveQuota}</span>
                  </td>
                  <td class="px-6 py-4 text-sm text-gray-900 uppercase">{emp.employmentStatus}</td>
                  <td class="px-6 py-4">
                    <StatusBadge status={emp.isActive ? 'active' : 'inactive'} />
                  </td>
                  <td class="px-6 py-4 text-right text-sm space-x-2">
                    {#if $isSuperAdmin}
                      <button class="text-primary-600 hover:text-primary-800" onclick={() => openEdit(emp)}>Edit</button>
                      <button class="text-red-600 hover:text-red-800" onclick={() => handleDelete(emp.id)}>Hapus</button>
                    {/if}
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
      <Input label="NIK Karyawan" bind:value={form.employeeCode} required disabled={!!editingEmployee} placeholder="1234567890" />
      <Input label="Nama Lengkap" bind:value={form.fullName} required />
      <Input label="Email" type="email" bind:value={form.email} placeholder="email@example.com" />
      <Input label="Telepon" bind:value={form.phone} required placeholder="08123456789" oninput={(val) => form.phone = val.replace(/[^0-9]/g, '')} />
      <SearchableSelect
        label="Gender"
        bind:value={form.gender}
        options={genderOptions}
        placeholder="Pilih gender..."
      />
      <Input label="Posisi" bind:value={form.position} required />
      <SearchableSelect
        label="Status Karyawan"
        bind:value={form.employmentStatus}
        options={employmentStatusOptions}
        placeholder="Pilih status karyawan..."
      />
      <DateInput label="Tanggal Masuk" bind:value={form.joinDate} required />
      {#if $isAdmin}
        <input type="hidden" bind:value={form.branchId} />
      {:else}
        <SearchableSelect
          label="Cabang"
          bind:value={form.branchId}
          options={branchOptions}
          placeholder="Cari nama atau kode cabang..."
          emptyText="Cabang tidak ditemukan"
          required
        />
      {/if}
      {#if !$isAdmin}
        <Input label="Kuota Cuti" type="number" bind:value={form.leaveQuota} required />
      {/if}
      <div class="flex items-center gap-3">
        <label class="text-sm font-medium text-gray-700">Status Aktif</label>
        <button
          type="button"
          class={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${form.isActive ? 'bg-primary-600' : 'bg-gray-300'}`}
          onclick={() => form.isActive = !form.isActive}
        >
          <span class={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${form.isActive ? 'translate-x-6' : 'translate-x-1'}`} />
        </button>
        <span class="text-sm text-gray-600">{form.isActive ? 'Aktif' : 'Nonaktif'}</span>
      </div>
    </div>
    <div class="flex justify-end gap-3 pt-4 border-t">
      <Button variant="secondary" onclick={() => showModal = false}>Batal</Button>
      <Button type="submit">{editingEmployee ? 'Simpan' : 'Tambah'}</Button>
    </div>
  </form>
</Modal>

<CsvImportModal
  open={showImportModal}
  title="Import Data Karyawan"
  requiredHeaders={['employee_code', 'full_name', 'phone', 'gender', 'position', 'employment_status', 'join_date', 'branch_code']}
  templateHeaders={['employee_code', 'full_name', 'email', 'phone', 'gender', 'position', 'employment_status', 'join_date', 'branch_code', 'leave_quota', 'is_active']}
  templateFileName="template-karyawan.csv"
  columnHelp={[
    { column: 'employee_code', description: 'NIK karyawan, bebas formatnya tapi harus unik', example: 'SKG007-001' },
    { column: 'full_name', description: 'Nama lengkap karyawan', example: 'Budi Santoso' },
    { column: 'email', description: 'Opsional. Email karyawan, harus unik jika diisi', example: 'budi@contoh.com' },
    { column: 'phone', description: 'Nomor HP aktif', example: '081234567890' },
    { column: 'gender', description: 'Jenis kelamin. Isi pria atau wanita (male/female juga diterima)', example: 'pria' },
    { column: 'position', description: 'Jabatan karyawan', example: 'Staff' },
    { column: 'employment_status', description: 'Status kerja: pkwtt, pkwt, trainee, atau parttime (tetap/kontrak/magang juga diterima)', example: 'pkwtt' },
    { column: 'join_date', description: 'Tanggal masuk, format YYYY-MM-DD', example: '2024-01-15' },
    { column: 'branch_code', description: 'Kode cabang (kolom Kode di halaman Cabang), harus sudah terdaftar', example: 'SKG007' },
    { column: 'leave_quota', description: 'Opsional. Kuota cuti per tahun dalam hari, angka bulat. Kosongkan untuk pakai default 12', example: '12' },
    { column: 'is_active', description: 'Opsional. Status keaktifan: aktif/nonaktif (true/false juga diterima). Default aktif', example: 'aktif' },
  ]}
  onImport={async (file) => {
    const response = await employeeStore.importCsv(file);
    const result = response.data || { imported: 0, errors: [] };
    if (result.imported > 0) {
      toast.success(`${result.imported} karyawan berhasil diimport`);
    }
    return result;
  }}
  onClose={() => showImportModal = false}
/>

<FilterModal
  bind:open={showFilterModal}
  title="Filter Karyawan"
  filters={filterConfig}
  onApply={handleApplyFilter}
  onReset={handleResetFilter}
  onClose={() => showFilterModal = false}
/>

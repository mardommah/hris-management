<script lang="ts">
  import { leaveStore } from '$lib/stores/leave.store';
  import { employeeStore } from '$lib/stores/employee.store';
  import { isSuperAdmin } from '$lib/stores/auth.store';
  import { leaveService } from '$lib/services/leave.service';
  import { toast } from '$lib/stores/toast.store';
  import Card from '$lib/components/ui/Card.svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import Spinner from '$lib/components/ui/Spinner.svelte';
  import StatusBadge from '$lib/components/ui/StatusBadge.svelte';
  import Modal from '$lib/components/ui/Modal.svelte';
  import FilterModal from '$lib/components/ui/FilterModal.svelte';
  import Input from '$lib/components/ui/Input.svelte';
  import Pagination from '$lib/components/ui/Pagination.svelte';
  import DateInput from '$lib/components/ui/DateInput.svelte';
  import type { LeaveRequest, LeaveStatus } from '$lib/services/leave.service';
  import { onMount } from 'svelte';

  let showModal = $state(false);
  let showDetailModal = $state(false);
  let showRejectModal = $state(false);
  let showCreateModal = $state(false);
  let showApproveModal = $state(false);
  let showCancelModal = $state(false);
  let showFilterModal = $state(false);
  let showDeleteModal = $state(false);
  let selectedLeave = $state<LeaveRequest | null>(null);
  let filterStatus = $state('');
  let rejectReason = $state('');
  let approveNotes = $state('');
  let approveTargetId = $state('');
  let submitting = $state(false);
  let search = $state('');
  let activeFilters = $state<Record<string, any>>({});
  let employeeSearch = $state('');
  let showEmployeeDropdown = $state(false);

  let filterConfig = $derived([
    { key: 'startDate', label: 'Dari Tanggal', type: 'date' as const },
    { key: 'endDate', label: 'Sampai Tanggal', type: 'date' as const },
  ]);

  let leaveForm = $state({
    employeeId: '',
    startDate: '',
    endDate: '',
    reason: '',
  });
  let selectedEmployee = $state<any>(null);
  let todayStr = $state(new Date().toISOString().split('T')[0]);
  let cancelTargetId = $state('');
  let deleteTarget = $state<LeaveRequest | null>(null);

  function formatDate(dateStr: string): string {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  }

  let filteredEmployees = $derived(
    employeeSearch
      ? $employeeStore.items.filter(e => 
          e.fullName.toLowerCase().includes(employeeSearch.toLowerCase()) ||
          e.employeeCode.toLowerCase().includes(employeeSearch.toLowerCase())
        )
      : $employeeStore.items
  );

  onMount(() => {
    leaveStore.load();
    employeeStore.load({ limit: 100 });
  });

  function handleFilter(status: string) {
    filterStatus = status;
    leaveStore.setFilters({
      search,
      ...activeFilters,
      status: status as LeaveStatus || undefined,
    });
  }

  function handleSearch() {
    leaveStore.setFilters({
      search,
      ...activeFilters,
      status: filterStatus as LeaveStatus || undefined,
    });
  }

  function handleApplyFilter(values: Record<string, any>) {
    activeFilters = {
      startDate: values.startDate || undefined,
      endDate: values.endDate || undefined,
    };
    leaveStore.setFilters({
      search,
      ...activeFilters,
      status: filterStatus as LeaveStatus || undefined,
    });
  }

  function handleResetFilter() {
    activeFilters = {};
    leaveStore.setFilters({
      search: search || undefined,
      status: filterStatus as LeaveStatus || undefined,
    });
  }

  function viewDetail(leave: LeaveRequest) {
    selectedLeave = leave;
    showDetailModal = true;
  }

  function openCreateModal() {
    leaveForm = {
      employeeId: '',
      startDate: '',
      endDate: '',
      reason: '',
    };
    selectedEmployee = null;
    employeeSearch = '';
    showEmployeeDropdown = false;
    showCreateModal = true;
  }

  function selectEmployee(emp: any) {
    leaveForm.employeeId = emp.id;
    selectedEmployee = emp;
    employeeSearch = emp.fullName;
    showEmployeeDropdown = false;
  }

  function handleEmployeeChange() {
    const emp = $employeeStore.items.find(e => e.id === leaveForm.employeeId);
    selectedEmployee = emp || null;
  }

  function getLeaveRemaining(): number {
    if (!selectedEmployee) return 0;
    const quota = selectedEmployee.leaveQuota ?? 0;
    const used = selectedEmployee.leaveUsed ?? 0;
    return quota - used;
  }

  function getLeaveDays(): number {
    if (!leaveForm.startDate || !leaveForm.endDate) return 0;
    const start = new Date(leaveForm.startDate);
    const end = new Date(leaveForm.endDate);
    if (end < start) return 0;
    const diffTime = Math.abs(end.getTime() - start.getTime());
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
  }

  async function handleSubmitLeave(e: Event) {
    e.preventDefault();
    if (submitting) return;
    
    submitting = true;
    try {
      await leaveService.create(leaveForm);
      toast.success('Pengajuan cuti berhasil dibuat');
      showCreateModal = false;
      await leaveStore.load();
    } catch (e: any) {
      toast.error(e.message || 'Gagal membuat pengajuan cuti');
    } finally {
      submitting = false;
    }
  }

  function openApproveModal(id: string) {
    approveNotes = '';
    approveTargetId = id;
    showApproveModal = true;
  }

  async function handleApprove() {
    if (!approveTargetId) return;
    try {
      await leaveStore.approve(approveTargetId, approveNotes);
      toast.success('Cuti berhasil disetujui');
      showApproveModal = false;
      showDetailModal = false;
      approveNotes = '';
      approveTargetId = '';
    } catch (e: any) {
      toast.error(e.message || 'Gagal menyetujui cuti');
    }
  }

  function openRejectModal(leave: LeaveRequest) {
    selectedLeave = leave;
    rejectReason = '';
    showRejectModal = true;
  }

  async function handleReject() {
    if (!selectedLeave || !rejectReason) return;
    try {
      await leaveStore.reject(selectedLeave.id, rejectReason);
      toast.success('Cuti berhasil ditolak');
      showRejectModal = false;
      showDetailModal = false;
      rejectReason = '';
    } catch (e: any) {
      toast.error(e.message || 'Gagal menolak cuti');
    }
  }

  function openCancelModal(id: string) {
    cancelTargetId = id;
    showCancelModal = true;
  }

  async function handleCancel() {
    if (!cancelTargetId) return;
    try {
      await leaveStore.cancel(cancelTargetId);
      toast.success('Cuti berhasil dibatalkan');
      showCancelModal = false;
      showDetailModal = false;
      cancelTargetId = '';
    } catch (e: any) {
      toast.error(e.message || 'Gagal membatalkan cuti');
    }
  }

  function openDeleteModal(leave: LeaveRequest) {
    deleteTarget = leave;
    showDeleteModal = true;
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await leaveStore.remove(deleteTarget.id);
      toast.success('Riwayat cuti berhasil dihapus');
      showDeleteModal = false;
      showDetailModal = false;
      deleteTarget = null;
    } catch (e: any) {
      toast.error(e.message || 'Gagal menghapus riwayat cuti');
    }
  }

  let statusFilters = [
    { value: '', label: 'Semua' },
    { value: 'pending', label: 'Menunggu' },
    { value: 'approved', label: 'Disetujui' },
    { value: 'rejected', label: 'Ditolak' },
  ];
</script>

<svelte:head>
  <title>Cuti - SKAGE HRIS</title>
</svelte:head>

<div class="space-y-6">
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
    <div>
      <h1 class="text-2xl font-bold text-gray-900">Cuti</h1>
      <p class="text-gray-600">Kelola pengajuan cuti karyawan</p>
    </div>
    <div class="w-fit">
      <Button onclick={openCreateModal}>
        <svg class="h-4 w-4 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
        </svg>
        Ajukan Cuti
      </Button>
    </div>
  </div>

  <!-- Status Filter Tabs -->
  <div class="flex gap-2">
    {#each statusFilters as sf}
      <button
        class="px-4 py-2 rounded-lg text-sm font-medium transition-colors
        {filterStatus === sf.value
          ? 'bg-primary-600 text-white'
          : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'}"
        onclick={() => handleFilter(sf.value)}
      >
        {sf.label}
      </button>
    {/each}
  </div>

  <!-- Search & Filter -->
  <Card>
    <div class="flex flex-col sm:flex-row sm:items-stretch sm:justify-end gap-3">
      <div class="w-full sm:w-80">
        <Input
          placeholder="Cari nama karyawan..."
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
    {#if $leaveStore.loading}
      <Spinner loading={true} />
    {:else}
      <div class="overflow-x-auto">
        <table class="min-w-full divide-y divide-gray-200">
          <thead class="bg-gray-50">
            <tr>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Karyawan</th>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Cabang</th>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Mulai</th>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Selesai</th>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Hari</th>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Aksi</th>
            </tr>
          </thead>
          <tbody class="bg-white divide-y divide-gray-200">
            {#if $leaveStore.items.length === 0}
              <tr>
                <td colspan={7} class="px-6 py-12 text-center text-sm text-gray-500">
                  Tidak ada data pengajuan cuti
                </td>
              </tr>
            {:else}
              {#each $leaveStore.items as leave}
                <tr class="hover:bg-gray-50">
                  <td class="px-6 py-4 text-sm text-gray-900">{leave.employeeName || '-'}</td>
                  <td class="px-6 py-4 text-sm text-gray-900">{leave.branchName || '-'}</td>
                  <td class="px-6 py-4 text-sm text-gray-900">{formatDate(leave.startDate)}</td>
                  <td class="px-6 py-4 text-sm text-gray-900">{formatDate(leave.endDate)}</td>
                  <td class="px-6 py-4 text-sm text-gray-900">{leave.totalDays}</td>
                  <td class="px-6 py-4"><StatusBadge status={leave.status} /></td>
                  <td class="px-6 py-4 text-sm space-x-2">
                    <button class="text-blue-600 hover:text-blue-800" onclick={() => viewDetail(leave)}>Detail</button>
                    {#if leave.status === 'pending' && $isSuperAdmin}
                      <button class="text-green-600 hover:text-green-800" onclick={() => openApproveModal(leave.id)}>Setuju</button>
                      <button class="text-red-600 hover:text-red-800" onclick={() => openRejectModal(leave)}>Tolak</button>
                    {/if}
                    {#if $isSuperAdmin}
                      <button class="text-red-600 hover:text-red-800" onclick={() => openDeleteModal(leave)}>Hapus</button>
                    {/if}
                  </td>
                </tr>
              {/each}
            {/if}
          </tbody>
        </table>
      </div>

      <Pagination
        page={$leaveStore.page}
        totalPages={$leaveStore.totalPages}
        total={$leaveStore.total}
        onPageChange={(p) => leaveStore.setPage(p)}
      />
    {/if}
  </Card>
</div>

<!-- Detail Modal -->
<Modal open={showDetailModal} title="Detail Pengajuan Cuti" onClose={() => showDetailModal = false}>
  {#if selectedLeave}
    <div class="space-y-4">
      <div class="grid grid-cols-2 gap-4">
        <div>
          <p class="text-sm text-gray-500">Karyawan</p>
          <p class="text-sm font-medium">{selectedLeave.employeeName || '-'}</p>
        </div>
        <div>
          <p class="text-sm text-gray-500">Cabang</p>
          <p class="text-sm font-medium">{selectedLeave.branchName || '-'}</p>
        </div>
        <div>
          <p class="text-sm text-gray-500">Tanggal Mulai</p>
          <p class="text-sm font-medium">{formatDate(selectedLeave.startDate)}</p>
        </div>
        <div>
          <p class="text-sm text-gray-500">Tanggal Selesai</p>
          <p class="text-sm font-medium">{formatDate(selectedLeave.endDate)}</p>
        </div>
        <div>
          <p class="text-sm text-gray-500">Total Hari</p>
          <p class="text-sm font-medium">{selectedLeave.totalDays} hari</p>
        </div>
        <div>
          <p class="text-sm text-gray-500">Status</p>
          <StatusBadge status={selectedLeave.status} />
        </div>
      </div>
      <div>
        <p class="text-sm text-gray-500">Alasan</p>
        <p class="text-sm">{selectedLeave.reason}</p>
      </div>
      {#if selectedLeave.rejectionReason}
        <div>
          <p class="text-sm text-red-500">Alasan Penolakan</p>
          <p class="text-sm text-red-700">{selectedLeave.rejectionReason}</p>
        </div>
      {/if}

      {#if selectedLeave.status === 'pending' && $isSuperAdmin}
        <div class="pt-4 border-t space-y-3">
          <Input label="Catatan (opsional)" bind:value={approveNotes} placeholder="Catatan persetujuan..." />
          <div class="flex justify-end gap-3">
            <Button variant="danger" onclick={() => openRejectModal(selectedLeave!)}>Tolak</Button>
            <Button variant="success" onclick={() => openApproveModal(selectedLeave!.id)}>Setujui</Button>
          </div>
        </div>
      {/if}

      {#if $isSuperAdmin}
        <div class="pt-4 border-t flex justify-end">
          <Button variant="danger" onclick={() => openDeleteModal(selectedLeave!)}>Hapus Riwayat</Button>
        </div>
      {/if}
    </div>
  {/if}
</Modal>

<!-- Reject Modal -->
<Modal open={showRejectModal} title="Tolak Pengajuan Cuti" size="sm" onClose={() => showRejectModal = false}>
  <div class="space-y-4">
    <div>
      <label class="block text-sm font-medium text-gray-700 mb-1">Alasan Penolakan *</label>
      <textarea
        class="block w-full rounded-lg border border-gray-300 px-4 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
        rows="3"
        bind:value={rejectReason}
        placeholder="Masukkan alasan penolakan..."
        required
      ></textarea>
    </div>
    <div class="flex justify-end gap-3">
      <Button variant="secondary" onclick={() => showRejectModal = false}>Batal</Button>
      <Button variant="danger" onclick={handleReject} disabled={!rejectReason}>Tolak</Button>
    </div>
  </div>
</Modal>

<!-- Approve Confirmation Modal -->
<Modal open={showApproveModal} title="Setujui Pengajuan Cuti" size="sm" onClose={() => showApproveModal = false}>
  <div class="space-y-4">
    <div class="flex items-center gap-3">
      <div class="flex-shrink-0 w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
        <svg class="w-6 h-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
        </svg>
      </div>
      <p class="text-sm text-gray-700">Apakah Anda yakin ingin menyetujui pengajuan cuti ini?</p>
    </div>
    <div>
      <label class="block text-sm font-medium text-gray-700 mb-1">Catatan (opsional)</label>
      <input
        type="text"
        class="block w-full rounded-lg border border-gray-300 px-4 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
        bind:value={approveNotes}
        placeholder="Catatan persetujuan..."
      />
    </div>
    <div class="flex justify-end gap-3">
      <Button variant="secondary" onclick={() => showApproveModal = false}>Batal</Button>
      <Button variant="success" onclick={handleApprove}>Setujui</Button>
    </div>
  </div>
</Modal>

<!-- Cancel Confirmation Modal -->
<Modal open={showCancelModal} title="Batalkan Pengajuan Cuti" size="sm" onClose={() => showCancelModal = false}>
  <div class="space-y-4">
    <div class="flex items-center gap-3">
      <div class="flex-shrink-0 w-10 h-10 rounded-full bg-yellow-100 flex items-center justify-center">
        <svg class="w-6 h-6 text-yellow-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
      </div>
      <p class="text-sm text-gray-700">Apakah Anda yakin ingin membatalkan pengajuan cuti ini? Tindakan ini tidak dapat dibatalkan.</p>
    </div>
    <div class="flex justify-end gap-3">
      <Button variant="secondary" onclick={() => showCancelModal = false}>Tidak</Button>
      <Button variant="danger" onclick={handleCancel}>Ya, Batalkan</Button>
    </div>
  </div>
</Modal>

<!-- Create Leave Modal -->
<Modal open={showCreateModal} title="Ajukan Pengajuan Cuti" onClose={() => showCreateModal = false}>
  <form onsubmit={handleSubmitLeave} class="space-y-4">
    <div>
      <label class="block text-sm font-medium text-gray-700 mb-1">Karyawan *</label>
      <div class="relative">
        <input
          type="text"
          class="block w-full rounded-lg border border-gray-300 px-4 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
          placeholder="Ketik nama atau NIK karyawan..."
          bind:value={employeeSearch}
          onfocus={() => showEmployeeDropdown = true}
          oninput={() => showEmployeeDropdown = true}
          required={!selectedEmployee}
        />
        {#if showEmployeeDropdown && filteredEmployees.length > 0}
          <div class="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
            {#each filteredEmployees as emp}
              <button
                type="button"
                class="w-full px-4 py-2 text-left hover:bg-gray-100 {leaveForm.employeeId === emp.id ? 'bg-primary-50' : ''}"
                onclick={() => selectEmployee(emp)}
              >
                <div class="font-medium">{emp.fullName}</div>
                <div class="text-sm text-gray-500">{emp.employeeCode} - {emp.position}</div>
              </button>
            {/each}
          </div>
        {/if}
      </div>
      <input type="hidden" bind:value={leaveForm.employeeId} required />
    </div>

    {#if selectedEmployee}
      <div class="bg-gray-50 rounded-lg p-3">
        <div class="flex justify-between text-sm">
          <span class="text-gray-600">Kuota Cuti:</span>
          <span class="font-medium">{selectedEmployee.leaveQuota} hari</span>
        </div>
        <div class="flex justify-between text-sm">
          <span class="text-gray-600">Sudah Digunakan:</span>
          <span class="font-medium">{selectedEmployee.leaveUsed} hari</span>
        </div>
        <div class="flex justify-between text-sm border-t mt-2 pt-2">
          <span class="text-gray-600 font-medium">Sisa Kuota:</span>
          <span class="font-bold {getLeaveRemaining() > 0 ? 'text-green-600' : 'text-red-600'}">
            {getLeaveRemaining()} hari
          </span>
        </div>
      </div>
    {/if}

    <div class="grid grid-cols-2 gap-4">
      <DateInput label="Tanggal Mulai" bind:value={leaveForm.startDate} min={todayStr} required />
      <DateInput label="Tanggal Selesai" bind:value={leaveForm.endDate} min={leaveForm.startDate || todayStr} required />
    </div>

    {#if leaveForm.startDate && leaveForm.endDate && getLeaveDays() > 0}
      <div class="text-sm {getLeaveDays() > getLeaveRemaining() ? 'text-red-600' : 'text-gray-600'}">
        Durasi: <span class="font-medium">{getLeaveDays()} hari</span>
        {#if getLeaveDays() > getLeaveRemaining()}
          <span class="text-red-600">(Melebihi sisa kuota!)</span>
        {/if}
      </div>
    {/if}

    <div>
      <label class="block text-sm font-medium text-gray-700 mb-1">Alasan *</label>
      <textarea
        class="block w-full rounded-lg border border-gray-300 px-4 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
        rows="3"
        bind:value={leaveForm.reason}
        placeholder="Masukkan alasan pengajuan cuti..."
        required
      ></textarea>
    </div>
    <div class="flex justify-end gap-3 pt-4 border-t">
      <Button variant="secondary" type="button" onclick={() => showCreateModal = false}>Batal</Button>
      <Button
        type="submit"
        disabled={submitting || getLeaveDays() > getLeaveRemaining() || getLeaveDays() === 0}
      >
        {submitting ? 'Mengirim...' : 'Kirim Pengajuan'}
      </Button>
    </div>
  </form>
</Modal>

<FilterModal
  bind:open={showFilterModal}
  title="Filter Cuti"
  filters={filterConfig}
  onApply={handleApplyFilter}
  onReset={handleResetFilter}
  onClose={() => showFilterModal = false}
/>

<!-- Delete Confirmation Modal -->
<Modal open={showDeleteModal} title="Hapus Riwayat Cuti" size="sm" onClose={() => showDeleteModal = false}>
  <div class="space-y-4">
    <div class="flex items-start gap-3">
      <div class="flex-shrink-0 w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
        <svg class="w-6 h-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
      </div>
      <div class="space-y-1">
        <p class="text-sm text-gray-700">Riwayat cuti ini akan dihapus permanen dan tidak bisa dikembalikan.</p>
        {#if deleteTarget}
          <p class="text-sm text-gray-500">
            {deleteTarget.employeeName || '-'} &middot; {formatDate(deleteTarget.startDate)} - {formatDate(deleteTarget.endDate)} ({deleteTarget.totalDays} hari)
          </p>
          {#if deleteTarget.status === 'approved'}
            <p class="text-sm text-yellow-700">Cuti sudah disetujui &mdash; kuota cuti terpakai karyawan akan dikembalikan {deleteTarget.totalDays} hari.</p>
          {/if}
        {/if}
      </div>
    </div>
    <div class="flex justify-end gap-3">
      <Button variant="secondary" onclick={() => showDeleteModal = false}>Batal</Button>
      <Button variant="danger" onclick={handleDelete}>Hapus</Button>
    </div>
  </div>
</Modal>

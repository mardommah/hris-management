<script lang="ts">
  import { leaveStore } from '$lib/stores/leave.store';
  import Card from '$lib/components/ui/Card.svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import Spinner from '$lib/components/ui/Spinner.svelte';
  import StatusBadge from '$lib/components/ui/StatusBadge.svelte';
  import Modal from '$lib/components/ui/Modal.svelte';
  import Input from '$lib/components/ui/Input.svelte';
  import Pagination from '$lib/components/ui/Pagination.svelte';
  import type { LeaveRequest, LeaveStatus } from '$lib/services/leave.service';
  import { onMount } from 'svelte';

  let showModal = $state(false);
  let showDetailModal = $state(false);
  let showRejectModal = $state(false);
  let selectedLeave = $state<LeaveRequest | null>(null);
  let filterStatus = $state('');
  let rejectReason = $state('');
  let approveNotes = $state('');

  onMount(() => {
    leaveStore.load();
  });

  function handleFilter(status: string) {
    filterStatus = status;
    leaveStore.setStatus(status as LeaveStatus || undefined);
  }

  function viewDetail(leave: LeaveRequest) {
    selectedLeave = leave;
    showDetailModal = true;
  }

  async function handleApprove(id: string) {
    if (confirm('Yakin ingin menyetujui cuti ini?')) {
      await leaveStore.approve(id, approveNotes);
      showDetailModal = false;
      approveNotes = '';
    }
  }

  function openRejectModal(leave: LeaveRequest) {
    selectedLeave = leave;
    rejectReason = '';
    showRejectModal = true;
  }

  async function handleReject() {
    if (!selectedLeave || !rejectReason) return;
    await leaveStore.reject(selectedLeave.id, rejectReason);
    showRejectModal = false;
    showDetailModal = false;
    rejectReason = '';
  }

  async function handleCancel(id: string) {
    if (confirm('Yakin ingin membatalkan cuti ini?')) {
      await leaveStore.cancel(id);
      showDetailModal = false;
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
  <title>Cuti - NeoHRIS</title>
</svelte:head>

<div class="space-y-6">
  <div>
    <h1 class="text-2xl font-bold text-gray-900">Cuti</h1>
    <p class="text-gray-600">Kelola pengajuan cuti karyawan</p>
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
                  <td class="px-6 py-4 text-sm text-gray-900">{new Date(leave.startDate).toLocaleDateString('id-ID')}</td>
                  <td class="px-6 py-4 text-sm text-gray-900">{new Date(leave.endDate).toLocaleDateString('id-ID')}</td>
                  <td class="px-6 py-4 text-sm text-gray-900">{leave.totalDays}</td>
                  <td class="px-6 py-4"><StatusBadge status={leave.status} /></td>
                  <td class="px-6 py-4 text-sm space-x-2">
                    <button class="text-blue-600 hover:text-blue-800" onclick={() => viewDetail(leave)}>Detail</button>
                    {#if leave.status === 'pending'}
                      <button class="text-green-600 hover:text-green-800" onclick={() => handleApprove(leave.id)}>Setuju</button>
                      <button class="text-red-600 hover:text-red-800" onclick={() => openRejectModal(leave)}>Tolak</button>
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
          <p class="text-sm font-medium">{new Date(selectedLeave.startDate).toLocaleDateString('id-ID')}</p>
        </div>
        <div>
          <p class="text-sm text-gray-500">Tanggal Selesai</p>
          <p class="text-sm font-medium">{new Date(selectedLeave.endDate).toLocaleDateString('id-ID')}</p>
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

      {#if selectedLeave.status === 'pending'}
        <div class="pt-4 border-t space-y-3">
          <Input label="Catatan (opsional)" bind:value={approveNotes} placeholder="Catatan persetujuan..." />
          <div class="flex justify-end gap-3">
            <Button variant="danger" onclick={() => openRejectModal(selectedLeave!)}>Tolak</Button>
            <Button variant="success" onclick={() => handleApprove(selectedLeave!.id)}>Setujui</Button>
          </div>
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

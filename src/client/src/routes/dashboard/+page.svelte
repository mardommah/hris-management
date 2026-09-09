<script lang="ts">
  import { authStore } from '$lib/stores/auth.store';
  import { goto } from '$app/navigation';
  import Card from '$lib/components/ui/Card.svelte';
  import Spinner from '$lib/components/ui/Spinner.svelte';
  import StatusBadge from '$lib/components/ui/StatusBadge.svelte';
  import { dashboardService, type SuperAdminDashboardData, type AdminDashboardSummary } from '$lib/services/dashboard.service';
  import { onMount } from 'svelte';

  let loading = $state(true);
  let error = $state('');
  let dashData = $state<SuperAdminDashboardData | null>(null);
  let adminData = $state<AdminDashboardSummary | null>(null);

  const user = $derived($authStore.user);
  const isSuperAdmin = $derived(user?.role === 'superadmin');

  const BRANCH_PAGE_SIZE = 5;
  const RECENT_LEAVE_LIMIT = 5;
  let branchPage = $state(1);

  const branchRows = $derived(dashData?.employeesByBranch ?? []);
  const branchTotalPages = $derived(Math.max(1, Math.ceil(branchRows.length / BRANCH_PAGE_SIZE)));
  // clamp kalau data berubah (mis. reload) dan page sekarang kelewat
  const branchCurrentPage = $derived(Math.min(branchPage, branchTotalPages));
  const branchPageRows = $derived(
    branchRows.slice((branchCurrentPage - 1) * BRANCH_PAGE_SIZE, branchCurrentPage * BRANCH_PAGE_SIZE)
  );

  function formatDate(dateStr: string): string {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  }

  onMount(async () => {
    if (!$authStore.isAuthenticated) {
      goto('/login', { replaceState: true });
      return;
    }

    try {
      if (isSuperAdmin) {
        const res = await dashboardService.getSuperAdminData();
        dashData = res.data || null;
      } else {
        const res = await dashboardService.getAdminData();
        adminData = res.data || null;
      }
    } catch (e: any) {
      error = e.message || 'Gagal memuat dashboard';
    } finally {
      loading = false;
    }
  });
</script>

<svelte:head>
  <title>Dashboard - SKAGE HRIS</title>
</svelte:head>

<div class="space-y-6">
  <div>
    <h1 class="text-2xl font-bold text-gray-900">Dashboard</h1>
    <p class="text-gray-600">Selamat datang, {user?.email}</p>
  </div>

  {#if loading}
    <Spinner loading={true} fullScreen={false} />
  {:else if error}
    <div class="bg-red-50 border-l-4 border-red-400 p-4">
      <p class="text-sm text-red-700">{error}</p>
    </div>
  {:else if isSuperAdmin && dashData}
    <!-- Super Admin Dashboard -->
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      <Card>
        <div class="text-center">
          <p class="text-3xl font-bold text-primary-600">{dashData.totalEmployees.total}</p>
          <p class="text-sm text-gray-600 mt-1">Total Karyawan</p>
        </div>
      </Card>
      <Card>
        <div class="text-center">
          <p class="text-3xl font-bold text-green-600">{dashData.totalEmployees.active}</p>
          <p class="text-sm text-gray-600 mt-1">Karyawan Aktif</p>
        </div>
      </Card>
      <Card>
        <div class="text-center">
          <p class="text-3xl font-bold text-yellow-600">{dashData.dailyLeave.pending}</p>
          <p class="text-sm text-gray-600 mt-1">Cuti Menunggu</p>
        </div>
      </Card>
      <Card>
        <div class="text-center">
          <p class="text-3xl font-bold text-blue-600">{dashData.employeesByBranch.length}</p>
          <p class="text-sm text-gray-600 mt-1">Total Cabang</p>
        </div>
      </Card>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <Card title="Distribusi Gender">
        <div class="space-y-3">
          <div class="flex items-center justify-between">
            <span class="text-sm text-gray-600">Laki-laki</span>
            <span class="text-sm font-medium">{dashData.totalEmployees.byGender.male}</span>
          </div>
          <div class="w-full bg-gray-200 rounded-full h-2">
            <div class="bg-blue-500 h-2 rounded-full" style="width: {dashData.totalEmployees.total > 0 ? (dashData.totalEmployees.byGender.male / dashData.totalEmployees.total * 100) : 0}%"></div>
          </div>
          <div class="flex items-center justify-between">
            <span class="text-sm text-gray-600">Perempuan</span>
            <span class="text-sm font-medium">{dashData.totalEmployees.byGender.female}</span>
          </div>
          <div class="w-full bg-gray-200 rounded-full h-2">
            <div class="bg-pink-500 h-2 rounded-full" style="width: {dashData.totalEmployees.total > 0 ? (dashData.totalEmployees.byGender.female / dashData.totalEmployees.total * 100) : 0}%"></div>
          </div>
        </div>
      </Card>

      <Card title="Status Karyawan">
        <div class="space-y-4">
          <div class="flex items-center justify-between">
            <span class="text-sm text-gray-600">PKWTT (Permanent)</span>
            <span class="text-sm font-medium">{dashData.totalEmployees.byEmploymentStatus.pkwtt}</span>
          </div>
          <div class="flex items-center justify-between">
            <span class="text-sm text-gray-600">PKWT (Contract)</span>
            <span class="text-sm font-medium">{dashData.totalEmployees.byEmploymentStatus.pkwt}</span>
          </div>
          <div class="flex items-center justify-between">
            <span class="text-sm text-gray-600">Trainee</span>
            <span class="text-sm font-medium">{dashData.totalEmployees.byEmploymentStatus.trainee}</span>
          </div>
          <div class="flex items-center justify-between">
            <span class="text-sm text-gray-600">Part Time</span>
            <span class="text-sm font-medium">{dashData.totalEmployees.byEmploymentStatus.parttime}</span>
          </div>
        </div>
      </Card>
    </div>

    <Card title="Karyawan per Cabang">
      <div class="overflow-x-auto overflow-y-auto max-h-80">
        <table class="min-w-full divide-y divide-gray-200">
          <thead class="bg-gray-50 sticky top-0 z-10">
            <tr>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Cabang</th>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Total</th>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Aktif</th>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Nonaktif</th>
            </tr>
          </thead>
          <tbody class="bg-white divide-y divide-gray-200">
            {#each branchPageRows as branch}
              <tr>
                <td class="px-6 py-4 text-sm text-gray-900">{branch.branchName}</td>
                <td class="px-6 py-4 text-sm text-gray-900">{branch.total}</td>
                <td class="px-6 py-4 text-sm text-green-600">{branch.active}</td>
                <td class="px-6 py-4 text-sm text-red-600">{branch.inactive}</td>
              </tr>
            {/each}
            {#if branchPageRows.length === 0}
              <tr>
                <td colspan="4" class="px-6 py-4 text-sm text-center text-gray-500">Belum ada cabang</td>
              </tr>
            {/if}
          </tbody>
        </table>
      </div>

      {#if branchRows.length > BRANCH_PAGE_SIZE}
        <div class="flex items-center justify-between border-t border-gray-200 pt-3 mt-3">
          <p class="text-sm text-gray-600">
            {(branchCurrentPage - 1) * BRANCH_PAGE_SIZE + 1}-{Math.min(branchCurrentPage * BRANCH_PAGE_SIZE, branchRows.length)}
            dari {branchRows.length} cabang
          </p>
          <div class="flex items-center gap-2">
            <button
              type="button"
              class="px-3 py-1 text-sm border border-gray-300 rounded-md disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
              disabled={branchCurrentPage <= 1}
              onclick={() => (branchPage = branchCurrentPage - 1)}
            >
              Sebelumnya
            </button>
            <span class="text-sm text-gray-600">{branchCurrentPage} / {branchTotalPages}</span>
            <button
              type="button"
              class="px-3 py-1 text-sm border border-gray-300 rounded-md disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
              disabled={branchCurrentPage >= branchTotalPages}
              onclick={() => (branchPage = branchCurrentPage + 1)}
            >
              Berikutnya
            </button>
          </div>
        </div>
      {/if}
    </Card>

    <Card title="Pengajuan Cuti Terbaru">
      <div class="overflow-x-auto">
        <table class="min-w-full divide-y divide-gray-200">
          <thead class="bg-gray-50">
            <tr>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Karyawan</th>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Cabang</th>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Tanggal</th>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Hari</th>
              <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
            </tr>
          </thead>
          <tbody class="bg-white divide-y divide-gray-200">
            {#each dashData.recentLeaveRequests.slice(0, RECENT_LEAVE_LIMIT) as leave}
              <tr>
                <td class="px-6 py-4 text-sm text-gray-900">{leave.employeeName}</td>
                <td class="px-6 py-4 text-sm text-gray-900">{leave.branchName}</td>
                <td class="px-6 py-4 text-sm text-gray-900">{formatDate(leave.startDate)}</td>
                <td class="px-6 py-4 text-sm text-gray-900">{leave.totalDays} hari</td>
                <td class="px-6 py-4"><StatusBadge status={leave.status as any} /></td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </Card>

  {:else if adminData}
    <!-- Admin Dashboard -->
    {#if adminData.employeesSummary.length === 0 && adminData.pendingLeaveCount === 0 && adminData.recentLeaves.length === 0}
      <Card>
        <div class="text-center py-8">
          <svg class="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
          </svg>
          <h3 class="mt-2 text-sm font-medium text-gray-900">Tidak ada data</h3>
          <p class="mt-1 text-sm text-gray-500">Belum ada data karyawan atau pengajuan cuti di cabang Anda.</p>
        </div>
      </Card>
    {:else}
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <div class="text-center">
            <p class="text-3xl font-bold text-primary-600">{adminData.employeesSummary.length}</p>
            <p class="text-sm text-gray-600 mt-1">Total Karyawan</p>
          </div>
        </Card>
        <Card>
          <div class="text-center">
            <p class="text-3xl font-bold text-yellow-600">
              {adminData.pendingLeaveCount}
            </p>
            <p class="text-sm text-gray-600 mt-1">Menunggu Persetujuan</p>
          </div>
        </Card>
        <Card>
          <div class="text-center">
            <p class="text-3xl font-bold text-green-600">
              {adminData.employeesSummary.reduce((acc, e) => acc + e.approved, 0)}
            </p>
            <p class="text-sm text-gray-600 mt-1">Cuti Disetujui</p>
          </div>
        </Card>
        <Card>
          <div class="text-center">
            <p class="text-3xl font-bold text-red-600">
              {adminData.employeesSummary.reduce((acc, e) => acc + e.rejected, 0)}
            </p>
            <p class="text-sm text-gray-600 mt-1">Cuti Ditolak</p>
          </div>
        </Card>
      </div>

      <Card title="Pengajuan Cuti Terbaru">
        <div class="overflow-x-auto">
          <table class="min-w-full divide-y divide-gray-200">
            <thead class="bg-gray-50">
              <tr>
                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Karyawan</th>
                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Posisi</th>
                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Tanggal</th>
                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Hari</th>
                <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
              </tr>
            </thead>
            <tbody class="bg-white divide-y divide-gray-200">
              {#each adminData.recentLeaves.slice(0, RECENT_LEAVE_LIMIT) as leave}
                <tr>
                  <td class="px-6 py-4 text-sm text-gray-900">{leave.employeeName}</td>
                  <td class="px-6 py-4 text-sm text-gray-900">{leave.position}</td>
                  <td class="px-6 py-4 text-sm text-gray-900">{formatDate(leave.startDate)}</td>
                  <td class="px-6 py-4 text-sm text-gray-900">{leave.totalDays} hari</td>
                  <td class="px-6 py-4"><StatusBadge status={leave.status as any} /></td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </Card>
    {/if}
  {:else}
    <Card>
      <p class="text-center text-gray-500">Tidak ada data dashboard</p>
    </Card>
  {/if}
</div>

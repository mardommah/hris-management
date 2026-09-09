<script lang="ts">
  import { branchStore } from '$lib/stores/branch.store';
  import { toast } from '$lib/stores/toast.store';
  import { isAdmin } from '$lib/stores/auth.store';
  import Card from '$lib/components/ui/Card.svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import Input from '$lib/components/ui/Input.svelte';
  import Spinner from '$lib/components/ui/Spinner.svelte';
  import StatusBadge from '$lib/components/ui/StatusBadge.svelte';
  import Modal from '$lib/components/ui/Modal.svelte';
  import Pagination from '$lib/components/ui/Pagination.svelte';
  import CsvImportModal from '$lib/components/ui/CsvImportModal.svelte';
  import type { Branch } from '$lib/services/branch.service';
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';

  let showModal = $state(false);
  let showImportModal = $state(false);
  let editingBranch = $state<Branch | null>(null);
  let search = $state('');

  let form = $state({
    name: '',
    code: '',
    address: '',
    phone: '',
  });

  onMount(() => {
    if ($isAdmin) {
      goto('/dashboard', { replaceState: true });
      return;
    }
    branchStore.load();
  });

  function openCreate() {
    editingBranch = null;
    form = { name: '', code: '', address: '', phone: '' };
    showModal = true;
  }

  function openEdit(branch: Branch) {
    editingBranch = branch;
    form = {
      name: branch.name,
      code: branch.code,
      address: branch.address,
      phone: branch.phone,
    };
    showModal = true;
  }

  async function handleSubmit(e: Event) {
    e.preventDefault();
    try {
      if (editingBranch) {
        await branchStore.update(editingBranch.id, form);
        toast.success('Cabang berhasil diupdate');
      } else {
        await branchStore.create(form);
        toast.success('Cabang berhasil dibuat');
      }
      showModal = false;
    } catch (err: any) {
      toast.error(err.message || 'Gagal menyimpan data cabang');
    }
  }

  async function handleDelete(id: string) {
    if (confirm('Yakin ingin menghapus cabang ini?')) {
      try {
        await branchStore.remove(id);
        toast.success('Cabang berhasil dihapus');
      } catch (err: any) {
        toast.error(err.message || 'Gagal menghapus cabang');
      }
    }
  }

  function handleSearch() {
    branchStore.setFilters({ search });
  }

  function resetFilter() {
    search = '';
    branchStore.setFilters({ search: undefined });
  }

  let headers = [
    { key: 'code', label: 'Kode' },
    { key: 'name', label: 'Nama Cabang' },
    { key: 'address', label: 'Alamat' },
    { key: 'phone', label: 'Telepon' },
    { key: 'isActive', label: 'Status' },
    { key: 'actions', label: 'Aksi', className: 'text-right' },
  ];
</script>

<svelte:head>
  <title>Cabang - SKAGE HRIS</title>
</svelte:head>

<div class="space-y-6">
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
    <div>
      <h1 class="text-2xl font-bold text-gray-900">Cabang</h1>
      <p class="text-gray-600">Kelola data cabang</p>
    </div>
    <div class="w-fit">
      <div class="flex gap-2">
        <Button variant="secondary" onclick={() => showImportModal = true}>
          <svg class="h-4 w-4 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
          </svg>
          Import CSV
        </Button>
        <Button onclick={openCreate}>+ Tambah</Button>
      </div>
    </div>
  </div>

  <!-- Filters -->
  <Card>
    <div class="flex flex-col sm:flex-row sm:items-stretch sm:justify-end gap-3">
      <div class="w-full sm:w-80">
        <Input
          placeholder="Cari nama, kode, alamat..."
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
        <Button variant="secondary" onclick={resetFilter}>
          <svg class="h-4 w-4 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Reset
        </Button>
      </div>
    </div>
  </Card>

  <!-- Table -->
  <Card>
    {#if $branchStore.loading}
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
            {#if $branchStore.items.length === 0}
              <tr>
                <td colspan={headers.length} class="px-6 py-12 text-center text-sm text-gray-500">
                  Tidak ada data cabang
                </td>
              </tr>
            {:else}
              {#each $branchStore.items as branch}
                <tr class="hover:bg-gray-50">
                  <td class="px-6 py-4 text-sm font-mono text-gray-900">{branch.code}</td>
                  <td class="px-6 py-4 text-sm text-gray-900">{branch.name}</td>
                  <td class="px-6 py-4 text-sm text-gray-900">{branch.address}</td>
                  <td class="px-6 py-4 text-sm text-gray-900">{branch.phone}</td>
                  <td class="px-6 py-4">
                    <StatusBadge status={branch.isActive ? 'active' : 'inactive'} />
                  </td>
                  <td class="px-6 py-4 text-right text-sm space-x-2">
                    <button class="text-primary-600 hover:text-primary-800" onclick={() => openEdit(branch)}>Edit</button>
                    <button class="text-red-600 hover:text-red-800" onclick={() => handleDelete(branch.id)}>Hapus</button>
                  </td>
                </tr>
              {/each}
            {/if}
          </tbody>
        </table>
      </div>

      <Pagination
        page={$branchStore.page}
        totalPages={$branchStore.totalPages}
        total={$branchStore.total}
        onPageChange={(p) => branchStore.setPage(p)}
      />
    {/if}
  </Card>
</div>

<Modal open={showModal} title={editingBranch ? 'Edit Cabang' : 'Tambah Cabang'} onClose={() => showModal = false}>
  <form onsubmit={handleSubmit} class="space-y-4">
    <Input label="Nama Cabang" bind:value={form.name} required />
    <Input label="Kode Cabang" bind:value={form.code} required disabled={!!editingBranch} placeholder="ABC123" />
    <Input label="Alamat" bind:value={form.address} required />
    <Input label="Telepon" bind:value={form.phone} required />
    <div class="flex justify-end gap-3 pt-4 border-t">
      <Button variant="secondary" onclick={() => showModal = false}>Batal</Button>
      <Button type="submit">{editingBranch ? 'Simpan' : 'Tambah'}</Button>
    </div>
  </form>
</Modal>

<CsvImportModal
  open={showImportModal}
  title="Import Data Cabang"
  requiredHeaders={['name', 'code', 'address', 'phone']}
  templateHeaders={['name', 'code', 'address', 'phone']}
  templateFileName="template-cabang.csv"
  columnHelp={[
    { column: 'name', description: 'Nama cabang', example: 'BANDANG' },
    { column: 'code', description: 'Kode cabang, harus unik. Dipakai kolom branch_code saat import karyawan', example: 'SKG007' },
    { column: 'address', description: 'Alamat cabang', example: 'Jl. Bandang No. 10' },
    { column: 'phone', description: 'Nomor telepon cabang', example: '081234567890' },
  ]}
  onImport={async (file) => {
    const response = await branchStore.importCsv(file);
    const result = response.data || { imported: 0, errors: [] };
    if (result.imported > 0) {
      toast.success(`${result.imported} cabang berhasil diimport`);
    }
    return result;
  }}
  onClose={() => showImportModal = false}
/>

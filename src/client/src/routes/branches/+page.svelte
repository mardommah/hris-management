<script lang="ts">
  import { branchStore } from '$lib/stores/branch.store';
  import Card from '$lib/components/ui/Card.svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import Input from '$lib/components/ui/Input.svelte';
  import Spinner from '$lib/components/ui/Spinner.svelte';
  import StatusBadge from '$lib/components/ui/StatusBadge.svelte';
  import Modal from '$lib/components/ui/Modal.svelte';
  import Pagination from '$lib/components/ui/Pagination.svelte';
  import type { Branch } from '$lib/services/branch.service';
  import { onMount } from 'svelte';

  let showModal = $state(false);
  let editingBranch = $state<Branch | null>(null);
  let search = $state('');

  let form = $state({
    name: '',
    code: '',
    address: '',
    phone: '',
  });

  onMount(() => {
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
      } else {
        await branchStore.create(form);
      }
      showModal = false;
    } catch (err: any) {
      alert(err.message || 'Gagal menyimpan data cabang');
    }
  }

  async function handleDelete(id: string) {
    if (confirm('Yakin ingin menghapus cabang ini?')) {
      await branchStore.remove(id);
    }
  }

  function handleSearch() {
    branchStore.setFilters({ search });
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
  <title>Cabang - NeoHRIS</title>
</svelte:head>

<div class="space-y-6">
  <div class="flex items-center justify-between">
    <div>
      <h1 class="text-2xl font-bold text-gray-900">Cabang</h1>
      <p class="text-gray-600">Kelola data cabang</p>
    </div>
    <Button onclick={openCreate}>+ Tambah Cabang</Button>
  </div>

  <!-- Filters -->
  <Card>
    <div class="flex flex-wrap gap-4 items-end">
      <div class="flex-1 min-w-[200px]">
        <Input
          placeholder="Cari nama, kode, alamat..."
          bind:value={search}
          onblur={handleSearch}
        />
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

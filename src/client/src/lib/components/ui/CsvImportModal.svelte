<script lang="ts">
  import Modal from './Modal.svelte';
  import Button from './Button.svelte';

  type ColumnHelp = {
    column: string;
    description: string;
    example: string;
  };

  let {
    open = false,
    title = 'Import CSV',
    requiredHeaders = [],
    templateHeaders = [],
    templateFileName = 'template.csv',
    columnHelp = [],
    onImport = async () => ({ imported: 0, errors: [] }),
    onClose = () => {},
  }: {
    open?: boolean;
    title?: string;
    requiredHeaders?: string[];
    templateHeaders?: string[];
    templateFileName?: string;
    columnHelp?: ColumnHelp[];
    onImport?: (file: File) => Promise<{ imported: number; errors: any[] }>;
    onClose?: () => void;
  } = $props();

  let file = $state<File | null>(null);
  let isDragOver = $state(false);
  let loading = $state(false);
  let result = $state<{ imported: number; errors: any[] } | null>(null);
  let error = $state<string | null>(null);

  function resetState() {
    file = null;
    isDragOver = false;
    loading = false;
    result = null;
    error = null;
  }

  function handleClose() {
    resetState();
    onClose();
  }

  function handleDrop(e: DragEvent) {
    e.preventDefault();
    isDragOver = false;
    const droppedFile = e.dataTransfer?.files[0];
    if (droppedFile && droppedFile.name.endsWith('.csv')) {
      file = droppedFile;
      result = null;
      error = null;
    } else {
      error = 'Hanya file CSV yang diperbolehkan';
    }
  }

  function handleDragOver(e: DragEvent) {
    e.preventDefault();
    isDragOver = true;
  }

  function handleDragLeave() {
    isDragOver = false;
  }

  function handleFileInput(e: Event) {
    const input = e.target as HTMLInputElement;
    const selectedFile = input.files?.[0];
    if (selectedFile) {
      file = selectedFile;
      result = null;
      error = null;
    }
  }

  async function handleImport() {
    if (!file) return;
    loading = true;
    error = null;
    try {
      const response = await onImport(file);
      result = response;
    } catch (e: any) {
      error = e.message || 'Gagal import data';
    } finally {
      loading = false;
    }
  }

  // CSV values may contain commas/quotes - escape them so the sample row stays valid
  function escapeCsv(value: string): string {
    return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
  }

  function downloadTemplate() {
    const lines: string[] = [];

    if (columnHelp.length > 0) {
      const pad = Math.max(...columnHelp.map(h => h.column.length));
      lines.push('# PETUNJUK PENGISIAN');
      lines.push('# Baris yang diawali tanda # diabaikan saat import - boleh dihapus.');
      lines.push('# Isi data mulai baris di bawah header. Satu baris = satu data.');
      lines.push('#');
      for (const help of columnHelp) {
        lines.push(`# ${help.column.padEnd(pad)} : ${help.description} (contoh: ${help.example})`);
      }
      lines.push('#');
    }

    lines.push(templateHeaders.join(','));

    if (columnHelp.length > 0) {
      const helpMap = new Map(columnHelp.map(h => [h.column, h.example]));
      const sample = templateHeaders.map(h => escapeCsv(helpMap.get(h) || ''));
      lines.push('# CONTOH (hapus tanda # di depan untuk memakai baris ini)');
      lines.push(`# ${sample.join(',')}`);
    }

    const csvContent = lines.join('\n') + '\n';
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = templateFileName;
    link.click();
    URL.revokeObjectURL(url);
  }
</script>

<Modal {open} {title} size="lg" onClose={handleClose}>
  <div class="space-y-4">
    <!-- Info -->
    <div class="bg-blue-50 border border-blue-200 rounded-lg p-4">
      <p class="text-sm text-blue-800 font-medium">Format CSV yang diperlukan:</p>
      <p class="text-xs text-blue-600 mt-1 font-mono">{requiredHeaders.join(', ')}</p>
    </div>

    {#if columnHelp.length > 0}
      <!-- Petunjuk pengisian -->
      <div class="border border-gray-200 rounded-lg overflow-hidden">
        <p class="text-sm font-medium text-gray-700 px-4 py-2 bg-gray-50 border-b border-gray-200">
          Petunjuk pengisian
        </p>
        <div class="max-h-56 overflow-y-auto">
          <table class="min-w-full text-xs">
            <thead class="bg-gray-50 text-gray-500">
              <tr>
                <th class="px-4 py-2 text-left font-medium">Kolom</th>
                <th class="px-4 py-2 text-left font-medium">Keterangan</th>
                <th class="px-4 py-2 text-left font-medium">Contoh</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-100">
              {#each columnHelp as help}
                <tr>
                  <td class="px-4 py-2 font-mono text-gray-900 whitespace-nowrap">{help.column}</td>
                  <td class="px-4 py-2 text-gray-600">{help.description}</td>
                  <td class="px-4 py-2 font-mono text-gray-500 whitespace-nowrap">{help.example}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        <p class="text-xs text-gray-500 px-4 py-2 bg-gray-50 border-t border-gray-200">
          Baris yang diawali tanda # diabaikan saat import.
        </p>
      </div>
    {/if}

    <!-- Download Template -->
    <div class="flex justify-end">
      <Button variant="secondary" size="sm" onclick={downloadTemplate}>
        <svg class="h-4 w-4 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
        </svg>
        Download Template
      </Button>
    </div>

    {#if !result}
      <!-- Drag & Drop Area -->
      <div
        class="border-2 border-dashed rounded-lg p-8 text-center transition-colors
          {isDragOver ? 'border-primary-500 bg-primary-50' : 'border-gray-300 hover:border-gray-400'}"
        role="button"
        tabindex="-1"
        ondrop={handleDrop}
        ondragover={handleDragOver}
        ondragleave={handleDragLeave}
      >
        <svg class="mx-auto h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
        </svg>
        <p class="mt-2 text-sm text-gray-600">
          {#if file}
            <span class="font-medium text-primary-600">{file.name}</span>
          {:else}
            Seret & lepas file CSV di sini, atau
          {/if}
        </p>
        {#if !file}
          <label class="mt-2 inline-block">
            <span class="text-sm font-medium text-primary-600 hover:text-primary-700 cursor-pointer">Pilih file</span>
            <input
              type="file"
              accept=".csv"
              class="hidden"
              onchange={handleFileInput}
            />
          </label>
        {/if}
        <p class="mt-1 text-xs text-gray-500">Maksimal 10MB</p>
      </div>

      {#if error}
        <div class="bg-red-50 border border-red-200 rounded-lg p-4">
          <p class="text-sm text-red-800">{error}</p>
        </div>
      {/if}

      <!-- Actions -->
      <div class="flex justify-end gap-3 pt-4 border-t">
        <Button variant="secondary" onclick={handleClose}>Batal</Button>
        <Button onclick={handleImport} disabled={!file || loading} {loading}>Import</Button>
      </div>
    {:else}
      <!-- Result -->
      <div class="space-y-3">
        <div class="bg-success-50 border border-success-200 rounded-lg p-4">
          <p class="text-sm text-success-800">
            <span class="font-medium">{result.imported}</span> data berhasil diimport
          </p>
        </div>

        {#if result.errors.length > 0}
          <div class="bg-warning-50 border border-warning-200 rounded-lg p-4">
            <p class="text-sm text-warning-800 font-medium mb-2">
              {result.errors.length} data gagal:
            </p>
            <div class="max-h-40 overflow-y-auto space-y-1">
              {#each result.errors as err}
                <p class="text-xs text-warning-700">
                  Baris {err.row}: {err.error}
                </p>
              {/each}
            </div>
          </div>
        {/if}

        <div class="flex justify-end pt-4 border-t">
          <Button onclick={handleClose}>Tutup</Button>
        </div>
      </div>
    {/if}
  </div>
</Modal>

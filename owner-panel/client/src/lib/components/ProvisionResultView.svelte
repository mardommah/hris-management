<script lang="ts">
  import type { ProvisionResult } from '$lib/types';
  let { result }: { result: ProvisionResult } = $props();
</script>

<div class="space-y-3 text-sm">
  <p>Langkah selesai: <b>{result.completed.join(', ') || '-'}</b></p>
  {#if result.error}
    <p class="text-danger-700">Gagal di langkah <b>{result.failedStep}</b>: {result.error}</p>
    <p class="text-gray-500">Perbaiki penyebabnya, lalu klik "Lanjutkan provisioning" di halaman tenant.</p>
  {/if}
  {#if result.adminPassword}
    <div class="rounded-lg border border-warning-300 bg-warning-50 p-3 break-all">
      <p class="font-semibold">Simpan sekarang — password tidak ditampilkan lagi.</p>
      <p>Login: {result.tenant?.base_url}/login</p>
      <p>Email: {result.tenant?.admin_email}</p>
      <p>Password: <code class="font-mono">{result.adminPassword}</code></p>
    </div>
  {/if}
  {#if result.manualDeploy}
    <div class="rounded-lg border border-primary-200 bg-primary-50 p-3">
      <p class="font-semibold">Langkah terakhir: deploy code (manual)</p>
      <ol class="list-decimal ml-5 mt-1 space-y-0.5">
        <li>Buka {#if result.manualDeploy.workflowUrl}<a class="text-primary-600 underline" href={result.manualDeploy.workflowUrl} target="_blank" rel="noopener">workflow Deploy di GitHub Actions</a>{:else}GitHub → tab Actions → workflow "Deploy"{/if}</li>
        <li>Klik <b>Run workflow</b></li>
        <li>Target: <b>custom</b>, project: <code class="font-mono">{result.manualDeploy.project}</code></li>
      </ol>
      <p class="mt-1 text-gray-500">Atau dari terminal: <code class="font-mono">./scripts/deploy.sh --project {result.manualDeploy.project}</code></p>
    </div>
  {/if}
  {#if result.actionsUrl}
    <p>Deploy berjalan di <a class="text-primary-600 underline" href={result.actionsUrl} target="_blank" rel="noopener">GitHub Actions</a>. Tenant online setelah workflow selesai (±3 menit).</p>
  {/if}
</div>

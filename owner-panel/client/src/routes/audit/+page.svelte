<script lang="ts">
  import { onMount } from 'svelte';
  import { api } from '$lib/api';
  import { fmtDateTime } from '$lib/format';
  import { toast } from '$lib/toast.svelte';
  import type { AuditEntry } from '$lib/types';

  let rows = $state<AuditEntry[]>([]);
  let loading = $state(true);

  onMount(async () => {
    try { rows = await api<AuditEntry[]>('/api/audit'); }
    catch (e: any) { toast(e.message, true); }
    finally { loading = false; }
  });
</script>

<h1 class="text-xl font-semibold mb-4">Audit log</h1>
<div class="card p-0 overflow-x-auto">
  <table class="w-full">
    <thead><tr><th class="th">Waktu</th><th class="th">Owner</th><th class="th">Aksi</th><th class="th">Tenant</th><th class="th">Detail</th></tr></thead>
    <tbody>
      {#if loading}<tr><td class="td text-gray-400" colspan="5">Memuat…</td></tr>
      {:else if rows.length === 0}<tr><td class="td text-gray-400" colspan="5">Kosong</td></tr>{/if}
      {#each rows as a (a.id)}
        <tr>
          <td class="td whitespace-nowrap">{fmtDateTime(a.created_at)}</td>
          <td class="td">{a.actor_email}</td>
          <td class="td font-mono text-xs">{a.action}</td>
          <td class="td">{a.tenant_slug ?? '-'}</td>
          <td class="td"><code class="text-xs text-gray-500 whitespace-pre-wrap break-all">{a.detail ?? ''}</code></td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>

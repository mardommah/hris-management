<script lang="ts">
  import '../app.css';
  import { onMount } from 'svelte';
  import { api } from '$lib/api';
  import { toasts } from '$lib/toast.svelte';

  let { children } = $props();
  let email = $state('');

  onMount(() => {
    api<{ email: string }>('/api/me').then((d) => (email = d.email)).catch(() => {});
  });
</script>

<div class="min-h-screen bg-gray-50 text-gray-900">
  <header class="bg-secondary-900 text-white">
    <div class="max-w-7xl mx-auto px-4 h-14 flex items-center gap-4">
      <a href="/" class="font-semibold">Owner Console <span class="text-secondary-400 font-normal">· NeoHRIS</span></a>
      <nav class="flex gap-4 text-sm text-secondary-300">
        <a href="/" class="hover:text-white">Tenant</a>
        <a href="/audit" class="hover:text-white">Audit log</a>
      </nav>
      <span class="flex-1"></span>
      <span class="text-sm text-secondary-400">{email}</span>
    </div>
  </header>

  <main class="max-w-7xl mx-auto px-4 py-6">
    {@render children?.()}
  </main>
</div>

<div class="fixed bottom-4 right-4 z-[70] space-y-2">
  {#each toasts as t (t.id)}
    <div class="max-w-sm rounded-lg px-4 py-3 text-sm text-white shadow-card-lg {t.error ? 'bg-danger-700' : 'bg-secondary-800'}">{t.message}</div>
  {/each}
</div>

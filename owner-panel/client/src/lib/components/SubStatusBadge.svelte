<script lang="ts">
  import Badge from '$hris/components/ui/Badge.svelte';
  import type { Subscription } from '$lib/types';

  let { sub }: { sub: Subscription | null } = $props();
  const map = { active: ['success', 'Aktif'], read_only: ['warning', 'Read-only'], suspended: ['danger', 'Suspended'] } as const;
</script>

{#if sub}
  <Badge variant={map[sub.status][0]} size="sm">{map[sub.status][1]}</Badge>
  {#if sub.manualOverride === 'suspended'}<span class="text-xs text-gray-500">(manual)</span>{/if}
{:else}
  <Badge size="sm">-</Badge>
{/if}

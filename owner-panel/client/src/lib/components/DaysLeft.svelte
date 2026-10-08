<script lang="ts">
  import type { Subscription } from '$lib/types';
  let { sub }: { sub: Subscription | null } = $props();
</script>

{#if !sub}
  -
{:else if sub.daysLeft === null}
  <span class="text-gray-400">tanpa tanggal</span>
{:else if sub.daysLeft >= 0}
  <span class={sub.daysLeft <= 7 ? 'text-warning-700 font-medium' : ''}>{sub.daysLeft} hari lagi</span>
{:else}
  <span class="text-danger-700 font-medium">lewat {-sub.daysLeft} hari</span>
{/if}

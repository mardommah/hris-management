<script lang="ts">
  let {
    page = 1,
    totalPages = 1,
    total = 0,
    onPageChange,
  }: {
    page: number;
    totalPages: number;
    total: number;
    onPageChange: (page: number) => void;
  } = $props();

  let pages = $derived(getPageNumbers(page, totalPages));

  function getPageNumbers(current: number, total: number): (number | '...')[] {
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    const result: (number | '...')[] = [1];
    if (current > 3) result.push('...');
    const start = Math.max(2, current - 1);
    const end = Math.min(total - 1, current + 1);
    for (let i = start; i <= end; i++) result.push(i);
    if (current < total - 2) result.push('...');
    result.push(total);
    return result;
  }
</script>

{#if totalPages > 1}
  <div class="flex items-center justify-between mt-4 px-6 py-3 border-t border-gray-200">
    <span class="text-sm text-gray-600">
      Halaman {page} dari {totalPages} ({total} data)
    </span>
    <div class="flex items-center gap-1">
      <button
        class="px-3 py-1.5 text-sm font-medium rounded-lg transition-colors
          {page <= 1 ? 'text-gray-400 cursor-not-allowed' : 'text-gray-700 hover:bg-gray-100'}"
        disabled={page <= 1}
        onclick={() => onPageChange(page - 1)}
      >
        &laquo;
      </button>

      {#each pages as p}
        {#if p === '...'}
          <span class="px-2 py-1.5 text-sm text-gray-400">...</span>
        {:else}
          <button
            class="px-3 py-1.5 text-sm font-medium rounded-lg transition-colors
              {p === page
                ? 'bg-primary-600 text-white'
                : 'text-gray-700 hover:bg-gray-100'}"
            onclick={() => onPageChange(p)}
          >
            {p}
          </button>
        {/if}
      {/each}

      <button
        class="px-3 py-1.5 text-sm font-medium rounded-lg transition-colors
          {page >= totalPages ? 'text-gray-400 cursor-not-allowed' : 'text-gray-700 hover:bg-gray-100'}"
        disabled={page >= totalPages}
        onclick={() => onPageChange(page + 1)}
      >
        &raquo;
      </button>
    </div>
  </div>
{/if}

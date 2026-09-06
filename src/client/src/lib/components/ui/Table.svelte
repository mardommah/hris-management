<script lang="ts">
  let {
    headers = [],
    data = [],
    emptyText = 'Tidak ada data',
    onRowClick = undefined,
  }: {
    headers: { key: string; label: string; className?: string }[];
    data: any[];
    emptyText?: string;
    onRowClick?: (item: any) => void;
  } = $props();
</script>

<div class="overflow-x-auto">
  <table class="min-w-full divide-y divide-gray-200">
    <thead class="bg-gray-50">
      <tr>
        {#each headers as header}
          <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider {header.className || ''}">
            {header.label}
          </th>
        {/each}
      </tr>
    </thead>
    <tbody class="bg-white divide-y divide-gray-200">
      {#if data.length === 0}
        <tr>
          <td colspan={headers.length} class="px-6 py-12 text-center text-sm text-gray-500">
            {emptyText}
          </td>
        </tr>
      {:else}
        {#each data as item, i}
          <tr
            class="hover:bg-gray-50 transition-colors {onRowClick ? 'cursor-pointer' : ''}"
            onclick={() => onRowClick?.(item)}
          >
            {#each headers as header}
              <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900 {header.className || ''}">
                <slot name="cell" {item} {header} rowIndex={i}>
                  {item[header.key] ?? '-'}
                </slot>
              </td>
            {/each}
          </tr>
        {/each}
      {/if}
    </tbody>
  </table>
</div>

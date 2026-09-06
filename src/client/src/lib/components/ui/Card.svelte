<script lang="ts">
  let {
    title = '',
    className = '',
    children,
  }: {
    title?: string;
    className?: string;
    children?: any;
  } = $props();
</script>

<div class="bg-white rounded-lg shadow-sm border border-gray-200 {className}">
  {#if title}
    <div class="px-6 py-4 border-b border-gray-200">
      <h3 class="text-lg font-semibold text-gray-900">{title}</h3>
    </div>
  {/if}
  <div class="p-6">
    {@render children?.()}
  </div>
</div>

<script lang="ts">
  let {
    open = false,
    title = '',
    size = 'md',
    onClose = () => {},
    children,
  }: {
    open?: boolean;
    title?: string;
    size?: 'sm' | 'md' | 'lg' | 'xl';
    onClose?: () => void;
    children?: any;
  } = $props();

  let sizeClasses = $derived({
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  }[size]);

  function handleBackdropClick(e: MouseEvent) {
    if (e.target === e.currentTarget) {
      onClose();
    }
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') onClose();
  }
</script>

<svelte:window onkeydown={handleKeydown} />

{#if open}
  <div
    class="fixed inset-0 z-50 overflow-y-auto bg-black bg-opacity-50 flex items-center justify-center p-4"
    role="dialog"
    aria-modal="true"
    onclick={handleBackdropClick}
  >
    <div class="bg-white rounded-xl shadow-xl w-full {sizeClasses} max-h-[90vh] overflow-y-auto">
      <div class="flex items-center justify-between px-6 py-4 border-b border-gray-200">
        <h3 class="text-lg font-semibold text-gray-900">{title}</h3>
        <button
          type="button"
          class="text-gray-400 hover:text-gray-600 transition-colors"
          onclick={onClose}
          aria-label="Tutup"
        >
          <svg class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
      <div class="p-6">
        {@render children?.()}
      </div>
    </div>
  </div>
{/if}

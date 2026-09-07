<script lang="ts">
  import Modal from './Modal.svelte';
  import Button from './Button.svelte';

  let {
    open = $bindable(false),
    title = 'Filter',
    filters = [],
    onApply = () => {},
    onReset = () => {},
    onClose = () => {},
  }: {
    open?: boolean;
    title?: string;
    filters?: FilterItem[];
    onApply?: (values: Record<string, any>) => void;
    onReset?: () => void;
    onClose?: () => void;
  } = $props();

  interface FilterItem {
    key: string;
    label: string;
    type: 'text' | 'select' | 'date';
    placeholder?: string;
    options?: { value: string; label: string }[];
    value?: any;
  }

  let filterValues = $state<Record<string, any>>({});

  $effect(() => {
    if (open) {
      filterValues = {};
      filters.forEach(f => {
        filterValues[f.key] = f.value ?? (f.type === 'select' ? '' : '');
      });
    }
  });

  function handleClose() {
    open = false;
    onClose();
  }

  function handleApply() {
    onApply(filterValues);
    handleClose();
  }

  function handleReset() {
    filterValues = {};
    filters.forEach(f => {
      filterValues[f.key] = f.type === 'select' ? '' : '';
    });
    onReset();
    handleClose();
  }
</script>

<Modal {open} {title} size="md" onClose={handleClose}>
  <div class="space-y-4">
    {#each filters as filter}
      <div>
        <label class="block text-sm font-medium text-gray-700 mb-1">{filter.label}</label>
        {#if filter.type === 'text'}
          <input
            type="text"
            class="block w-full rounded-lg border border-gray-300 px-4 py-2 text-base focus:outline-none focus:ring-2 focus:ring-primary-500"
            placeholder={filter.placeholder || ''}
            bind:value={filterValues[filter.key]}
          />
        {:else if filter.type === 'select'}
          <select
            class="block w-full rounded-lg border border-gray-300 px-4 py-2 text-base focus:outline-none focus:ring-2 focus:ring-primary-500"
            bind:value={filterValues[filter.key]}
          >
            <option value="">Semua</option>
            {#each filter.options || [] as opt}
              <option value={opt.value}>{opt.label}</option>
            {/each}
          </select>
        {:else if filter.type === 'date'}
          <input
            type="date"
            class="block w-full rounded-lg border border-gray-300 px-4 py-2 text-base focus:outline-none focus:ring-2 focus:ring-primary-500"
            bind:value={filterValues[filter.key]}
          />
        {/if}
      </div>
    {/each}

    <div class="flex justify-end gap-3 pt-4 border-t">
      <Button variant="secondary" onclick={handleReset}>Reset</Button>
      <Button onclick={handleApply}>Terapkan Filter</Button>
    </div>
  </div>
</Modal>

<script lang="ts">
  type Option = {
    value: string;
    label: string;
    description?: string;
  };

  let {
    label = '',
    value = $bindable(''),
    options = [],
    placeholder = 'Cari...',
    required = false,
    disabled = false,
    emptyText = 'Tidak ada data',
    onChange = (_v: string) => {},
  }: {
    label?: string;
    value?: string;
    options?: Option[];
    placeholder?: string;
    required?: boolean;
    disabled?: boolean;
    emptyText?: string;
    onChange?: (value: string) => void;
  } = $props();

  const MENU_MAX_HEIGHT = 240;
  const GAP = 4;

  let search = $state('');
  let open = $state(false);
  let highlighted = $state(0);
  let inputEl = $state<HTMLInputElement | null>(null);
  let menuEl = $state<HTMLDivElement | null>(null);
  let menuPos = $state({ top: 0, left: 0, width: 0, maxHeight: MENU_MAX_HEIGHT });

  let selected = $derived(options.find(o => o.value === value) || null);

  // While closed the input mirrors the selection; while open it holds the query
  let display = $derived(open ? search : (selected?.label ?? ''));

  let filtered = $derived(
    open && search
      ? options.filter(o =>
          o.label.toLowerCase().includes(search.toLowerCase()) ||
          (o.description || '').toLowerCase().includes(search.toLowerCase())
        )
      : options
  );

  // The menu lives on <body> so a scrollable/overflow-hidden parent (modal card)
  // cannot clip it. Position is mirrored from the input on every open/scroll/resize.
  function portal(node: HTMLElement) {
    document.body.appendChild(node);
    return {
      destroy() {
        node.remove();
      },
    };
  }

  function updatePosition() {
    if (!inputEl) return;
    const rect = inputEl.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom - GAP * 2;
    const spaceAbove = rect.top - GAP * 2;
    const openUp = spaceBelow < Math.min(MENU_MAX_HEIGHT, spaceAbove) && spaceAbove > spaceBelow;
    const available = Math.max(120, Math.min(MENU_MAX_HEIGHT, openUp ? spaceAbove : spaceBelow));

    menuPos = {
      top: openUp ? rect.top - GAP - available : rect.bottom + GAP,
      left: rect.left,
      width: rect.width,
      maxHeight: available,
    };
  }

  $effect(() => {
    if (!open) return;

    updatePosition();
    const onScroll = () => updatePosition();
    // capture phase so scrolling any ancestor container repositions the menu too
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
    };
  });

  function openList() {
    if (disabled) return;
    search = '';
    open = true;
    highlighted = Math.max(0, options.findIndex(o => o.value === value));
  }

  function closeList() {
    open = false;
    search = '';
  }

  function select(option: Option) {
    value = option.value;
    onChange(option.value);
    closeList();
  }

  function handleInput(e: Event) {
    search = (e.target as HTMLInputElement).value;
    open = true;
    highlighted = 0;
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        openList();
        return;
      }
      const total = filtered.length;
      if (total > 0) {
        highlighted = (highlighted + (e.key === 'ArrowDown' ? 1 : -1) + total) % total;
      }
    } else if (e.key === 'Enter') {
      if (open && filtered[highlighted]) {
        e.preventDefault();
        select(filtered[highlighted]);
      }
    } else if (e.key === 'Escape') {
      if (open) {
        // keep Escape from reaching the modal, which would close the whole form
        e.stopPropagation();
        closeList();
      }
    } else if (e.key === 'Tab') {
      closeList();
    }
  }

  function handleWindowPointerDown(e: MouseEvent) {
    if (!open) return;
    const target = e.target as Node;
    if (inputEl?.contains(target) || menuEl?.contains(target)) return;
    closeList();
  }
</script>

<svelte:window onmousedown={handleWindowPointerDown} />

<div>
  {#if label}
    <label class="block text-sm font-medium text-gray-700 mb-1">
      {label}{#if required}<span class="text-red-500"> *</span>{/if}
    </label>
  {/if}

  <div class="relative">
    <input
      bind:this={inputEl}
      type="text"
      class="block w-full rounded-lg border border-gray-300 px-4 py-2 pr-8 focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:bg-gray-100 disabled:text-gray-500"
      {placeholder}
      {disabled}
      required={required && !value}
      value={display}
      onfocus={openList}
      onclick={openList}
      oninput={handleInput}
      onkeydown={handleKeydown}
      autocomplete="off"
      role="combobox"
      aria-expanded={open}
      aria-controls="searchable-select-list"
    />

    <svg
      class="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 transition-transform {open ? 'rotate-180' : ''}"
      fill="none" viewBox="0 0 24 24" stroke="currentColor"
    >
      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
    </svg>
  </div>
</div>

{#if open}
  <div
    use:portal
    bind:this={menuEl}
    id="searchable-select-list"
    role="listbox"
    class="fixed z-[60] bg-white border border-gray-300 rounded-lg shadow-lg overflow-y-auto"
    style="top: {menuPos.top}px; left: {menuPos.left}px; width: {menuPos.width}px; max-height: {menuPos.maxHeight}px;"
  >
    {#if filtered.length === 0}
      <p class="px-4 py-2 text-sm text-gray-500">{emptyText}</p>
    {:else}
      {#each filtered as option, i}
        <button
          type="button"
          role="option"
          aria-selected={option.value === value}
          class="w-full px-4 py-2 text-left hover:bg-gray-100
            {i === highlighted ? 'bg-gray-100' : ''}
            {option.value === value ? 'bg-primary-50' : ''}"
          onclick={() => select(option)}
          onmouseenter={() => highlighted = i}
        >
          <div class="text-sm text-gray-900">{option.label}</div>
          {#if option.description}
            <div class="text-xs text-gray-500">{option.description}</div>
          {/if}
        </button>
      {/each}
    {/if}
  </div>
{/if}

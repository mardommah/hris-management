<script lang="ts">
  let {
    value = $bindable(''),
    label = '',
    placeholder = 'dd/mm/yyyy',
    disabled = false,
    required = false,
    min = '',
    max = '',
    name = '',
    error = null,
  }: {
    value?: string;
    label?: string;
    placeholder?: string;
    disabled?: boolean;
    required?: boolean;
    min?: string;
    max?: string;
    name?: string;
    error?: string | null;
  } = $props();

  let hiddenInput: HTMLInputElement;
  let displayValue = $state('');

  function formatDateToDisplay(yyyyMmDd: string): string {
    if (!yyyyMmDd) return '';
    const parts = yyyyMmDd.split('-');
    if (parts.length !== 3) return yyyyMmDd;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  function parseDisplayToValue(ddMmYyyy: string): string {
    if (!ddMmYyyy) return '';
    const parts = ddMmYyyy.split('/');
    if (parts.length !== 3) return ddMmYyyy;
    return `${parts[2]}-${parts[1]}-${parts[0]}`;
  }

  function isValidDate(ddMmYyyy: string): boolean {
    if (!ddMmYyyy) return false;
    const parts = ddMmYyyy.split('/');
    if (parts.length !== 3) return false;
    const day = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10);
    const year = parseInt(parts[2], 10);
    if (isNaN(day) || isNaN(month) || isNaN(year)) return false;
    if (year < 1900 || year > 2100) return false;
    if (month < 1 || month > 12) return false;
    if (day < 1 || day > 31) return false;
    const date = new Date(year, month - 1, day);
    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
  }

  $effect(() => {
    displayValue = formatDateToDisplay(value);
  });

  function handleDisplayInput(e: Event) {
    const target = e.target as HTMLInputElement;
    let val = target.value.replace(/[^0-9/]/g, '');

    if (val.length === 2 && displayValue.length === 1) {
      val = val + '/';
    }
    if (val.length === 5 && displayValue.length === 4) {
      val = val + '/';
    }
    if (val.length > 10) {
      val = val.slice(0, 10);
    }

    displayValue = val;

    if (val.length === 10 && isValidDate(val)) {
      value = parseDisplayToValue(val);
    } else if (val === '') {
      value = '';
    }
  }

  function handleDisplayBlur() {
    if (displayValue && displayValue.length === 10 && isValidDate(displayValue)) {
      value = parseDisplayToValue(displayValue);
    }
    displayValue = formatDateToDisplay(value);
  }

  function openPicker() {
    if (disabled) return;
    hiddenInput?.showPicker?.();
  }

  function handleHiddenChange(e: Event) {
    const target = e.target as HTMLInputElement;
    value = target.value;
    displayValue = formatDateToDisplay(value);
  }
</script>

<div class="space-y-1">
  {#if label}
    <label class="block text-sm font-medium text-secondary-700">
      {label}
      {#if required}
        <span class="text-danger-500 ml-1">*</span>
      {/if}
    </label>
  {/if}

  <div class="relative group">
    <input
      type="text"
      {name}
      {placeholder}
      {disabled}
      {required}
      maxlength="10"
      value={displayValue}
      oninput={handleDisplayInput}
      onblur={handleDisplayBlur}
      readonly
      class="block w-full rounded-lg border px-4 py-2 pr-10 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-offset-2 cursor-pointer
        {error
          ? 'border-danger-300 focus:border-danger-500 focus:ring-danger-500'
          : 'border-secondary-300 focus:border-primary-500 focus:ring-primary-500'
        }"
    />
    <button
      type="button"
      {disabled}
      class="absolute inset-y-0 right-0 flex items-center pr-3 text-secondary-400 hover:text-primary-500 transition-colors"
      onclick={openPicker}
      tabindex="-1"
    >
      <svg class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    </button>
    <input
      type="date"
      bind:this={hiddenInput}
      {min}
      {max}
      {disabled}
      value={value}
      onchange={handleHiddenChange}
      class="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
      tabindex="-1"
    />
  </div>

  {#if error}
    <p class="text-sm text-danger-600">{error}</p>
  {/if}
</div>

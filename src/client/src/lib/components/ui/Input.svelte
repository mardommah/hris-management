<script lang="ts">
  export let type: 'text' | 'email' | 'password' | 'number' | 'tel' | 'date' = 'text';
  export let value: string | number = '';
  export let name: string = '';
  export let label: string = '';
  export let placeholder: string = '';
  export let disabled = false;
  export let required = false;
  export let error: string | null = null;
  export let helperText: string | null = null;
  export let fullWidth = false;
  export let size: 'sm' | 'md' | 'lg' = 'md';
  
  // Bind value
  export { value as bindValue };
  
  // Input event handlers
  const handleInput = (event: Event) => {
    const target = event.target as HTMLInputElement;
    value = target.value;
    dispatch('input', value);
  };
  
  const handleChange = (event: Event) => {
    const target = event.target as HTMLInputElement;
    value = target.value;
    dispatch('change', value);
  };
  
  // Create dispatch
  import { createEventDispatcher } from 'svelte';
  const dispatch = createEventDispatcher();
  
  // Compute classes
  $: sizeClasses = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2 text-base',
    lg: 'px-5 py-3 text-lg',
  }[size];
  
  $: inputClasses = `
    block w-full rounded-lg border
    focus:outline-none focus:ring-2 focus:ring-offset-2
    transition-all duration-200
    disabled:opacity-50 disabled:cursor-not-allowed
    ${sizeClasses}
    ${error
      ? 'border-danger-300 focus:border-danger-500 focus:ring-danger-500'
      : 'border-secondary-300 focus:border-primary-500 focus:ring-primary-500'
    }
    ${fullWidth ? 'w-full' : ''}
  `;
</script>

<div class={`space-y-1 ${fullWidth ? 'w-full' : ''}`}>
  {#if label}
    <label
      for={name}
      class="block text-sm font-medium text-secondary-700"
    >
      {label}
      {#if required}
        <span class="text-danger-500 ml-1">*</span>
      {/if}
    </label>
  {/if}
  
  <div class="relative">
    <input
      {type}
      {name}
      {placeholder}
      {disabled}
      {required}
      bind:value={bindValue}
      class={inputClasses}
      on:input={handleInput}
      on:change={handleChange}
      on:blur={() => dispatch('blur')}
      on:focus={() => dispatch('focus')}
    />
    
    {#if type === 'password' && value}
      <button
        type="button"
        class="absolute inset-y-0 right-0 pr-3 flex items-center text-secondary-400 hover:text-secondary-600"
        on:click={() => dispatch('togglePassword')}
      >
        <svg
          class="h-5 w-5"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          {#if type === 'password'}
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
            />
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
            />
          {:else}
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L6.59 6.59m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"
            />
          {/if}
        </svg>
      </button>
    {/if}
  </div>
  
  {#if error}
    <p class="text-sm text-danger-600">{error}</p>
  {/if}
  
  {#if helperText && !error}
    <p class="text-sm text-secondary-500">{helperText}</p>
  {/if}
</div>
<script lang="ts">
  let {
    variant = 'default',
    size = 'md',
    children,
  }: {
    variant?: 'default' | 'primary' | 'success' | 'danger' | 'warning' | 'info';
    size?: 'sm' | 'md';
    children?: any;
  } = $props();

  let classes = $derived({
    default: 'bg-gray-100 text-gray-800',
    primary: 'bg-blue-100 text-blue-800',
    success: 'bg-green-100 text-green-800',
    danger: 'bg-red-100 text-red-800',
    warning: 'bg-yellow-100 text-yellow-800',
    info: 'bg-cyan-100 text-cyan-800',
  }[variant]);

  let sizeClasses = $derived({
    sm: 'px-2 py-0.5 text-xs',
    md: 'px-2.5 py-0.5 text-sm',
  }[size]);
</script>

<span class="inline-flex items-center font-medium rounded-full {classes} {sizeClasses}">
  {@render children?.()}
</span>

<script lang="ts">
  let {
    status,
  }: {
    status: 'active' | 'inactive' | 'pending' | 'approved' | 'rejected' | 'cancelled';
  } = $props();

  let config = $derived({
    active: { label: 'Aktif', classes: 'bg-green-100 text-green-800' },
    inactive: { label: 'Nonaktif', classes: 'bg-gray-100 text-gray-800' },
    pending: { label: 'Menunggu', classes: 'bg-yellow-100 text-yellow-800' },
    approved: { label: 'Disetujui', classes: 'bg-green-100 text-green-800' },
    rejected: { label: 'Ditolak', classes: 'bg-red-100 text-red-800' },
    cancelled: { label: 'Dibatalkan', classes: 'bg-gray-100 text-gray-800' },
  }[status]);
</script>

<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium {config.classes}">
  {config.label}
</span>

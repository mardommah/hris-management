<script lang="ts">
  import { onMount } from 'svelte';
  import { authStore } from '$lib/stores/auth.store';
  import { goto } from '$app/navigation';

  let checking = $state(true);

  onMount(async () => {
    // Wait a bit for localStorage to be loaded
    await new Promise(resolve => setTimeout(resolve, 100));

    // If user is stored in localStorage, try to refresh from server
    if ($authStore.isAuthenticated) {
      try {
        const result = await authStore.refreshUser();
        if (result.success) {
          goto('/dashboard', { replaceState: true });
          return;
        }
      } catch (error) {
        console.error('Failed to refresh user:', error);
      }
    }

    // If not authenticated or refresh failed, go to login
    goto('/login', { replaceState: true });
  });
</script>

<div class="min-h-screen flex items-center justify-center">
  <div class="text-center">
    <div class="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
    <p class="mt-4 text-gray-600">Memuat...</p>
  </div>
</div>

<style>
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
  .animate-spin {
    animation: spin 1s linear infinite;
  }
</style>

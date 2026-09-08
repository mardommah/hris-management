<script lang="ts">
  import { authStore } from '$lib/stores/auth.store';
  import { goto } from '$app/navigation';
  import Button from '$lib/components/ui/Button.svelte';
  import Input from '$lib/components/ui/Input.svelte';

  let email = $state('');
  let password = $state('');
  let loading = $state(false);
  let error = $state('');

  async function handleLogin(e: Event) {
    e.preventDefault();
    if (!email || !password) {
      error = 'Email dan password harus diisi';
      return;
    }

    loading = true;
    error = '';

    try {
      const result = await authStore.login(email, password);
      if (result.success) {
        // Give a moment for the store to update
        await new Promise(resolve => setTimeout(resolve, 100));
        goto('/dashboard', { replaceState: true });
      } else {
        error = result.error || 'Login gagal. Silakan coba lagi.';
      }
    } catch (e: any) {
      error = e?.message || 'Login gagal. Silakan coba lagi.';
    } finally {
      loading = false;
    }
  }
</script>

<svelte:head>
  <title>Login - SKAGE HRIS</title>
</svelte:head>

<div class="h-screen flex flex-col bg-gradient-to-br from-blue-500 to-blue-700 px-4 sm:px-6 lg:px-8 overflow-auto">
  <div class="flex-1 flex items-center justify-center py-8">
    <div class="max-w-md w-full">
      <div class="text-center mb-8">
        <h1 class="text-3xl font-bold text-white">SKAGE HRIS</h1>
        <p class="mt-2 text-blue-100">Human Resources Information System</p>
      </div>

      <div class="card p-8">
        <h2 class="text-xl font-semibold text-gray-900 mb-6 text-center">Masuk ke Akun Anda</h2>

        {#if error}
          <div class="bg-red-50 border-l-4 border-red-400 p-4 mb-6">
            <p class="text-sm text-red-700">{error}</p>
          </div>
        {/if}

        <form onsubmit={handleLogin}>
          <div class="space-y-4">
            <Input
              type="email"
              label="Email"
              placeholder="Masukkan email"
              bind:value={email}
              required
              fullWidth
            />

            <Input
              type="password"
              label="Password"
              placeholder="Masukkan password"
              bind:value={password}
              required
              fullWidth
            />
          </div>

          <div class="mt-6">
            <Button
              type="submit"
              {loading}
              fullWidth
              size="lg"
            >
              Masuk
            </Button>
          </div>
        </form>
      </div>
    </div>
  </div>

  <footer class="py-4 text-center text-sm text-blue-200">
    &copy; {new Date().getFullYear()} SKAGE HRIS. All rights reserved.
  </footer>
</div>

<script lang="ts">
  import { authStore } from '$lib/stores/auth.store';
  import Card from '$lib/components/ui/Card.svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import Input from '$lib/components/ui/Input.svelte';
  import Modal from '$lib/components/ui/Modal.svelte';

  let showChangePassword = $state(false);
  let passwordForm = $state({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  let passwordLoading = $state(false);
  let passwordError = $state('');
  let passwordSuccess = $state('');

  const roleLabels: Record<string, string> = {
    superadmin: 'Super Admin',
    admin: 'Admin',
    employee: 'Karyawan',
  };

  async function handleChangePassword(e: Event) {
    e.preventDefault();
    passwordError = '';
    passwordSuccess = '';

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      passwordError = 'Password baru tidak cocok';
      return;
    }

    if (passwordForm.newPassword.length < 6) {
      passwordError = 'Password baru minimal 6 karakter';
      return;
    }

    passwordLoading = true;
    try {
      const response = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Gagal mengubah password');
      }

      passwordSuccess = 'Password berhasil diubah';
      passwordForm = { currentPassword: '', newPassword: '', confirmPassword: '' };
      setTimeout(() => {
        showChangePassword = false;
        passwordSuccess = '';
      }, 1500);
    } catch (err: any) {
      passwordError = err.message;
    } finally {
      passwordLoading = false;
    }
  }
</script>

<div class="max-w-2xl mx-auto space-y-6">
  <h1 class="text-2xl font-bold text-gray-900">Profile</h1>

  <Card>
    <div class="p-6">
      <div class="flex items-center gap-6">
        <div class="h-20 w-20 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0">
          <span class="text-2xl font-bold text-primary-700">
            {$authStore.user?.email?.charAt(0).toUpperCase() || 'U'}
          </span>
        </div>
        <div>
          <h2 class="text-xl font-semibold text-gray-900">{$authStore.user?.email || 'User'}</h2>
          <p class="text-sm text-gray-500 capitalize">{roleLabels[$authStore.user?.role || ''] || $authStore.user?.role || '-'}</p>
        </div>
      </div>
    </div>
  </Card>

  <Card>
    <div class="p-6">
      <h3 class="text-lg font-semibold text-gray-900 mb-4">Informasi Akun</h3>
      <dl class="space-y-4">
        <div class="flex flex-col sm:flex-row sm:gap-4">
          <dt class="text-sm font-medium text-gray-500 w-40 flex-shrink-0">Email</dt>
          <dd class="text-sm text-gray-900">{$authStore.user?.email || '-'}</dd>
        </div>
        <div class="flex flex-col sm:flex-row sm:gap-4">
          <dt class="text-sm font-medium text-gray-500 w-40 flex-shrink-0">Role</dt>
          <dd class="text-sm text-gray-900">{roleLabels[$authStore.user?.role || ''] || '-'}</dd>
        </div>
        <div class="flex flex-col sm:flex-row sm:gap-4">
          <dt class="text-sm font-medium text-gray-500 w-40 flex-shrink-0">Cabang</dt>
          <dd class="text-sm text-gray-900">{($authStore.user as any)?.branch?.name || ($authStore.user?.branchId ? 'ID: ' + $authStore.user.branchId : '-')}</dd>
        </div>
        <div class="flex flex-col sm:flex-row sm:gap-4">
          <dt class="text-sm font-medium text-gray-500 w-40 flex-shrink-0">User ID</dt>
          <dd class="text-sm text-gray-500 font-mono">{$authStore.user?.id || '-'}</dd>
        </div>
      </dl>
    </div>
  </Card>

  <Card>
    <div class="p-6">
      <div class="flex items-center justify-between">
        <div>
          <h3 class="text-lg font-semibold text-gray-900">Password</h3>
          <p class="text-sm text-gray-500 mt-1">Ubah password akun kamu</p>
        </div>
        <Button onclick={() => showChangePassword = true}>Ubah Password</Button>
      </div>
    </div>
  </Card>
</div>

<Modal open={showChangePassword} title="Ubah Password" onClose={() => { showChangePassword = false; passwordError = ''; passwordSuccess = ''; }}>
  <form onsubmit={handleChangePassword} class="space-y-4">
    <Input label="Password Saat Ini" type="password" bind:value={passwordForm.currentPassword} required />
    <Input label="Password Baru" type="password" bind:value={passwordForm.newPassword} required />
    <Input label="Konfirmasi Password Baru" type="password" bind:value={passwordForm.confirmPassword} required />

    {#if passwordError}
      <p class="text-sm text-red-600">{passwordError}</p>
    {/if}
    {#if passwordSuccess}
      <p class="text-sm text-green-600">{passwordSuccess}</p>
    {/if}

    <div class="flex justify-end gap-3 pt-2">
      <Button type="button" variant="secondary" onclick={() => { showChangePassword = false; passwordError = ''; passwordSuccess = ''; }}>Batal</Button>
      <Button type="submit" disabled={passwordLoading}>
        {passwordLoading ? 'Menyimpan...' : 'Simpan'}
      </Button>
    </div>
  </form>
</Modal>

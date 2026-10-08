<script lang="ts">
  import { onMount } from 'svelte';
  import Button from '$hris/components/ui/Button.svelte';
  import Modal from '$hris/components/ui/Modal.svelte';
  import Badge from '$hris/components/ui/Badge.svelte';
  import SubStatusBadge from '$lib/components/SubStatusBadge.svelte';
  import DaysLeft from '$lib/components/DaysLeft.svelte';
  import ProvisionResultView from '$lib/components/ProvisionResultView.svelte';
  import { api } from '$lib/api';
  import { fmtDateTime, pct } from '$lib/format';
  import { toast } from '$lib/toast.svelte';
  import type { ProvisionResult, TenantSummary } from '$lib/types';

  let tenants = $state<TenantSummary[]>([]);
  let loading = $state(true);
  let probing = $state(false);

  let showNew = $state(false);
  let showRegister = $state(false);
  let saving = $state(false);
  let formError = $state('');
  let provisionResult = $state<ProvisionResult | null>(null);

  let newForm = $state({ name: '', slug: '', adminEmail: '', trialDays: 14 });
  let regForm = $state({ name: '', slug: '', baseUrl: '', pagesProject: '', d1DatabaseName: '' });

  async function load() {
    loading = true;
    try { tenants = await api<TenantSummary[]>('/api/tenants'); }
    catch (e: any) { toast(e.message, true); }
    finally { loading = false; }
  }

  async function probe() {
    probing = true;
    try { await api('/api/probe', { method: 'POST' }); toast('Cek uptime selesai'); await load(); }
    catch (e: any) { toast(e.message, true); }
    finally { probing = false; }
  }

  async function submitNew(e: SubmitEvent) {
    e.preventDefault();
    saving = true; formError = '';
    try {
      provisionResult = await api<ProvisionResult>('/api/tenants/provision', { method: 'POST', body: newForm });
      showNew = false;
      newForm = { name: '', slug: '', adminEmail: '', trialDays: 14 };
      load();
    } catch (err: any) { formError = err.message; }
    finally { saving = false; }
  }

  async function submitRegister(e: SubmitEvent) {
    e.preventDefault();
    saving = true; formError = '';
    try {
      await api('/api/tenants', { method: 'POST', body: regForm });
      showRegister = false;
      regForm = { name: '', slug: '', baseUrl: '', pagesProject: '', d1DatabaseName: '' };
      toast('Tenant terdaftar');
      load();
    } catch (err: any) { formError = err.message; }
    finally { saving = false; }
  }

  onMount(load);
</script>

<div class="flex flex-wrap items-center gap-2 mb-4">
  <h1 class="text-xl font-semibold mr-auto">Tenant ({tenants.length})</h1>
  <Button size="sm" variant="secondary" loading={probing} onclick={probe}>Cek Uptime Sekarang</Button>
  <Button size="sm" variant="secondary" onclick={() => { formError = ''; showRegister = true; }}>Daftarkan Tenant Lama</Button>
  <Button size="sm" onclick={() => { formError = ''; showNew = true; }}>+ Buat Tenant</Button>
</div>

<div class="card p-0 overflow-x-auto">
  <table class="w-full">
    <thead>
      <tr>
        <th class="th">Tenant</th><th class="th">Langganan</th><th class="th">Sisa</th>
        <th class="th">Uptime API</th><th class="th">DB 24j</th><th class="th">Cek terakhir</th>
        <th class="th">Insiden</th><th class="th">Login 24j</th>
      </tr>
    </thead>
    <tbody>
      {#if loading}
        <tr><td class="td text-gray-400" colspan="8">Memuat…</td></tr>
      {:else if tenants.length === 0}
        <tr><td class="td text-gray-400" colspan="8">Belum ada tenant.</td></tr>
      {/if}
      {#each tenants as t (t.slug)}
        <tr class="hover:bg-gray-50">
          <td class="td">
            <a href="/t/{t.slug}" class="font-medium text-primary-700 hover:underline">{t.name}</a>
            {#if t.provision_status !== 'ready'}
              <Badge size="sm" variant={t.provision_status === 'failed' ? 'danger' : 'warning'}>{t.provision_status}</Badge>
            {/if}
            <div class="text-xs text-gray-500">{t.base_url}</div>
            {#if t.error}<div class="text-xs text-danger-700">{t.error}</div>{/if}
          </td>
          <td class="td"><SubStatusBadge sub={t.subscription} /><div class="text-xs text-gray-500">{t.subscription?.plan ?? ''}</div></td>
          <td class="td"><DaysLeft sub={t.subscription} /></td>
          <td class="td">{pct(t.uptime24h?.api)}<div class="text-xs text-gray-500">7h: {pct(t.uptime7d?.api)}</div></td>
          <td class="td">{pct(t.uptime24h?.db)}</td>
          <td class="td">
            {#if t.lastCheck}
              {t.lastCheck.latency_ms} ms
              {#if !t.lastCheck.api_ok}<Badge size="sm" variant="danger">down</Badge>{/if}
              <div class="text-xs text-gray-500">{fmtDateTime(t.lastCheck.checked_at)}</div>
            {:else}-{/if}
          </td>
          <td class="td">{#if t.openIncidents}<Badge size="sm" variant="danger">{t.openIncidents}</Badge>{:else}0{/if}</td>
          <td class="td">
            {#if t.logins24h}
              {t.logins24h.total}
              {#if t.logins24h.failed}<span class="text-xs text-danger-700">({t.logins24h.failed} gagal)</span>{/if}
            {:else}-{/if}
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<Modal open={showNew} title="Buat Tenant Baru" onClose={() => (showNew = false)}>
  <form onsubmit={submitNew}>
    <p class="text-sm text-gray-500">Membuat D1, migrasi, akun superadmin, trial, Pages project, lalu trigger deploy GitHub Actions.</p>
    <label class="label" for="n-name">Nama company</label>
    <input id="n-name" class="input" required placeholder="PT Maju Jaya" bind:value={newForm.name} />
    <label class="label" for="n-slug">Slug — URL jadi https://&lt;slug&gt;-hris.pages.dev</label>
    <input id="n-slug" class="input" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxlength="40" placeholder="maju-jaya" bind:value={newForm.slug} />
    <label class="label" for="n-email">Email superadmin pertama</label>
    <input id="n-email" class="input" type="email" required bind:value={newForm.adminEmail} />
    <label class="label" for="n-trial">Trial (hari)</label>
    <input id="n-trial" class="input" type="number" min="0" max="365" required bind:value={newForm.trialDays} />
    {#if formError}<p class="mt-3 text-sm text-danger-700">{formError}</p>{/if}
    <div class="mt-5 flex justify-end gap-2">
      <Button variant="secondary" onclick={() => (showNew = false)}>Batal</Button>
      <Button type="submit" loading={saving}>Buat & Deploy</Button>
    </div>
  </form>
</Modal>

<Modal open={showRegister} title="Daftarkan Tenant Lama" onClose={() => (showRegister = false)}>
  <form onsubmit={submitRegister}>
    <p class="text-sm text-gray-500">Resource Cloudflare tidak diubah. Syarat: code terbaru sudah ter-deploy dan migrasi 0006 sudah di-apply ke D1-nya.</p>
    <label class="label" for="r-name">Nama company</label>
    <input id="r-name" class="input" required bind:value={regForm.name} />
    <label class="label" for="r-slug">Slug</label>
    <input id="r-slug" class="input" required pattern="[a-z0-9]+(-[a-z0-9]+)*" bind:value={regForm.slug} />
    <label class="label" for="r-url">Base URL</label>
    <input id="r-url" class="input" type="url" required placeholder="https://neohris.pages.dev" bind:value={regForm.baseUrl} />
    <label class="label" for="r-pages">Nama Pages project</label>
    <input id="r-pages" class="input" placeholder="neohris" bind:value={regForm.pagesProject} />
    <label class="label" for="r-d1">Nama D1 database</label>
    <input id="r-d1" class="input" required placeholder="neohris-db" bind:value={regForm.d1DatabaseName} />
    {#if formError}<p class="mt-3 text-sm text-danger-700">{formError}</p>{/if}
    <div class="mt-5 flex justify-end gap-2">
      <Button variant="secondary" onclick={() => (showRegister = false)}>Batal</Button>
      <Button type="submit" loading={saving}>Daftarkan</Button>
    </div>
  </form>
</Modal>

<Modal open={provisionResult !== null} title={provisionResult?.error ? 'Provisioning berhenti' : 'Tenant dibuat'} onClose={() => (provisionResult = null)}>
  {#if provisionResult}<ProvisionResultView result={provisionResult} />{/if}
  <div class="mt-5 flex justify-end"><Button onclick={() => (provisionResult = null)}>Tutup</Button></div>
</Modal>

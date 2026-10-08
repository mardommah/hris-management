<script lang="ts">
  import { page } from '$app/stores';
  import Button from '$hris/components/ui/Button.svelte';
  import Modal from '$hris/components/ui/Modal.svelte';
  import Badge from '$hris/components/ui/Badge.svelte';
  import SubStatusBadge from '$lib/components/SubStatusBadge.svelte';
  import DaysLeft from '$lib/components/DaysLeft.svelte';
  import ProvisionResultView from '$lib/components/ProvisionResultView.svelte';
  import { api } from '$lib/api';
  import { fmtDate, fmtDateTime, pct, rupiah, witaInputDate } from '$lib/format';
  import { toast } from '$lib/toast.svelte';
  import type { LoginEvent, ProvisionResult, TenantDetail } from '$lib/types';

  let slug = $derived($page.params.slug ?? "");
  let base = $derived(`/api/tenants/${encodeURIComponent(slug)}`);

  let t = $state<TenantDetail | null>(null);
  let loadError = $state('');

  type Dialog = 'pay' | 'sub' | 'suspend' | 'resume' | null;
  let dialog = $state<Dialog>(null);
  let saving = $state(false);
  let formError = $state('');
  let provisionResult = $state<ProvisionResult | null>(null);
  let retrying = $state(false);

  let payForm = $state({ plan: '', amount: 0, months: 1, method: 'transfer', reference: '' });
  let subForm = $state({ plan: '', periodEnd: '', graceDays: 7 });
  let suspendForm = $state({ reason: '' });

  let logins = $state<LoginEvent[]>([]);
  let loginsLoading = $state(false);
  let loginFilter = $state({ success: '', days: '7', email: '' });

  async function load() {
    loadError = '';
    try {
      t = await api<TenantDetail>(base);
      if (t.d1_database_id) loadLogins();
    } catch (e: any) { loadError = e.message; }
  }

  async function loadLogins() {
    loginsLoading = true;
    try {
      const q = new URLSearchParams({ ...loginFilter, limit: '200' });
      logins = await api<LoginEvent[]>(`${base}/logins?${q}`);
    } catch (e: any) { toast(e.message, true); }
    finally { loginsLoading = false; }
  }

  function open(d: Exclude<Dialog, null>) {
    formError = '';
    const s = t?.subscription;
    if (d === 'sub' && s) subForm = { plan: s.plan === 'unmanaged' ? 'trial' : s.plan, periodEnd: witaInputDate(s.periodEnd), graceDays: s.graceDays };
    if (d === 'pay') payForm = { plan: s && !['trial', 'unmanaged'].includes(s.plan) ? s.plan : '', amount: 0, months: 1, method: 'transfer', reference: '' };
    if (d === 'suspend') suspendForm = { reason: '' };
    dialog = d;
  }

  async function submit(path: string, method: string, body: unknown, success: string) {
    saving = true; formError = '';
    try {
      await api(`${base}${path}`, { method, body });
      dialog = null;
      toast(success);
      await load();
    } catch (e: any) { formError = e.message; }
    finally { saving = false; }
  }

  async function retryProvision() {
    retrying = true;
    try {
      provisionResult = await api<ProvisionResult>(`${base}/provision/retry`, { method: 'POST' });
      await load();
    } catch (e: any) { toast(e.message, true); }
    finally { retrying = false; }
  }

  $effect(() => { slug; t = null; load(); });
</script>

<p class="mb-4"><a href="/" class="text-sm text-primary-600 hover:underline">← Semua tenant</a></p>

{#if loadError}
  <div class="card text-danger-700">{loadError}</div>
{:else if !t}
  <p class="text-gray-400">Memuat…</p>
{:else}
  {@const s = t.subscription}
  <div class="grid gap-4 lg:grid-cols-2 mb-4">
    <div class="card">
      <h1 class="text-lg font-semibold mb-3">{t.name}
        {#if t.provision_status !== 'ready'}<Badge size="sm" variant={t.provision_status === 'failed' ? 'danger' : 'warning'}>{t.provision_status}</Badge>{/if}
      </h1>
      <dl class="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
        <dt class="text-gray-500">URL</dt><dd><a class="text-primary-600 hover:underline" href={t.base_url} target="_blank" rel="noopener">{t.base_url}</a></dd>
        <dt class="text-gray-500">Slug</dt><dd>{t.slug}</dd>
        <dt class="text-gray-500">Pages</dt><dd>{t.pages_project ?? '-'}</dd>
        <dt class="text-gray-500">D1</dt><dd>{t.d1_database_name}</dd>
        <dt class="text-gray-500">Uptime API</dt><dd>24j {pct(t.uptime24h?.api)} · 7h {pct(t.uptime7d?.api)}</dd>
        <dt class="text-gray-500">Uptime DB</dt><dd>24j {pct(t.uptime24h?.db)} · 7h {pct(t.uptime7d?.db)}</dd>
        <dt class="text-gray-500">Latency rata-rata</dt><dd>{t.uptime24h ? `${t.uptime24h.avgLatencyMs} ms` : '-'}</dd>
      </dl>
    </div>

    <div class="card">
      <h2 class="font-semibold mb-3">Langganan</h2>
      {#if s}
        <dl class="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
          <dt class="text-gray-500">Status</dt><dd><SubStatusBadge sub={s} /></dd>
          <dt class="text-gray-500">Paket</dt><dd>{s.plan}</dd>
          <dt class="text-gray-500">Berakhir</dt><dd>{fmtDate(s.periodEnd)} — <DaysLeft sub={s} /></dd>
          <dt class="text-gray-500">Masa tenggang</dt><dd>{s.graceDays} hari{#if s.graceEndsAt} (read-only sampai {fmtDate(s.graceEndsAt)}){/if}</dd>
          {#if s.suspendedReason}<dt class="text-gray-500">Alasan suspend</dt><dd>{s.suspendedReason}</dd>{/if}
        </dl>
        <div class="mt-4 flex flex-wrap gap-2">
          <Button size="sm" onclick={() => open('pay')}>Catat Pembayaran</Button>
          <Button size="sm" variant="secondary" onclick={() => open('sub')}>Atur Tanggal / Trial</Button>
          {#if s.manualOverride === 'suspended'}
            <Button size="sm" variant="success" onclick={() => open('resume')}>Resume</Button>
          {:else}
            <Button size="sm" variant="danger" onclick={() => open('suspend')}>Suspend</Button>
          {/if}
        </div>
      {:else}
        <p class="text-sm text-gray-500">{t.error ?? 'Belum tersedia (provisioning belum selesai).'}</p>
      {/if}
    </div>
  </div>

  {#if t.provision_status !== 'ready'}
    <div class="card mb-4 border-warning-300">
      <h2 class="font-semibold mb-2">Provisioning: {t.provision_status}</h2>
      <p class="text-sm">Langkah terakhir selesai: <b>{t.provision_step ?? '-'}</b></p>
      {#if t.provision_error}<p class="text-sm text-danger-700 mt-1 break-all">{t.provision_error}</p>{/if}
      <div class="mt-3"><Button size="sm" loading={retrying} onclick={retryProvision}>Lanjutkan provisioning</Button></div>
    </div>
  {/if}

  <div class="card mb-4">
    <div class="flex flex-wrap items-end gap-2 mb-3">
      <h2 class="font-semibold mr-auto">Login</h2>
      <select class="input w-auto" bind:value={loginFilter.success}>
        <option value="">Semua</option><option value="1">Sukses</option><option value="0">Gagal</option>
      </select>
      <select class="input w-auto" bind:value={loginFilter.days}>
        <option value="1">24 jam</option><option value="7">7 hari</option><option value="30">30 hari</option><option value="90">90 hari</option>
      </select>
      <input class="input w-56" placeholder="Cari email" bind:value={loginFilter.email} onkeydown={(e) => e.key === 'Enter' && loadLogins()} />
      <Button size="sm" variant="secondary" loading={loginsLoading} onclick={loadLogins}>Tampilkan</Button>
    </div>
    <div class="overflow-x-auto">
      <table class="w-full">
        <thead><tr><th class="th">Waktu</th><th class="th">Email</th><th class="th">Hasil</th><th class="th">IP</th><th class="th">Negara</th><th class="th">Browser</th></tr></thead>
        <tbody>
          {#each logins as l, i (i)}
            <tr>
              <td class="td whitespace-nowrap">{fmtDateTime(l.created_at)}</td>
              <td class="td">{l.email}</td>
              <td class="td">{#if l.success}<Badge size="sm" variant="success">sukses</Badge>{:else}<Badge size="sm" variant="danger">{l.failure_reason ?? 'gagal'}</Badge>{/if}</td>
              <td class="td font-mono text-xs">{l.ip ?? '-'}</td>
              <td class="td">{l.country ?? '-'}</td>
              <td class="td text-xs text-gray-500 max-w-xs break-words">{l.user_agent ?? '-'}</td>
            </tr>
          {:else}
            <tr><td class="td text-gray-400" colspan="6">{loginsLoading ? 'Memuat…' : 'Tidak ada data'}</td></tr>
          {/each}
        </tbody>
      </table>
    </div>
  </div>

  <div class="grid gap-4 lg:grid-cols-2 mb-4">
    <div class="card p-0 overflow-x-auto">
      <h2 class="font-semibold px-5 pt-4 pb-2">Insiden</h2>
      <table class="w-full">
        <thead><tr><th class="th">Jenis</th><th class="th">Mulai</th><th class="th">Selesai</th><th class="th">Error</th></tr></thead>
        <tbody>
          {#each t.incidents as inc (inc.id)}
            <tr>
              <td class="td">{inc.kind}</td>
              <td class="td whitespace-nowrap">{fmtDateTime(inc.started_at)}</td>
              <td class="td whitespace-nowrap">{#if inc.resolved_at}{fmtDateTime(inc.resolved_at)}{:else}<Badge size="sm" variant="danger">terbuka</Badge>{/if}</td>
              <td class="td text-xs text-gray-500 break-all">{inc.last_error ?? ''}</td>
            </tr>
          {:else}
            <tr><td class="td text-gray-400" colspan="4">Tidak ada</td></tr>
          {/each}
        </tbody>
      </table>
    </div>
    <div class="card p-0 overflow-x-auto">
      <h2 class="font-semibold px-5 pt-4 pb-2">Uptime harian (WITA)</h2>
      <table class="w-full">
        <thead><tr><th class="th">Tanggal</th><th class="th">API</th><th class="th">DB</th><th class="th">Latency</th><th class="th">Cek</th></tr></thead>
        <tbody>
          {#each t.uptimeDaily as d (d.date)}
            <tr>
              <td class="td">{d.date}</td>
              <td class="td">{pct(d.api_ok_count / d.checks_total)}</td>
              <td class="td">{pct(d.db_ok_count / d.checks_total)}</td>
              <td class="td">{d.avg_latency_ms ?? '-'} ms</td>
              <td class="td">{d.checks_total}</td>
            </tr>
          {:else}
            <tr><td class="td text-gray-400" colspan="5">Belum ada rollup (dibuat tiap 00:05 WITA)</td></tr>
          {/each}
        </tbody>
      </table>
    </div>
  </div>

  <div class="card p-0 overflow-x-auto">
    <h2 class="font-semibold px-5 pt-4 pb-2">Riwayat Pembayaran</h2>
    <table class="w-full">
      <thead><tr><th class="th">Waktu</th><th class="th">Paket</th><th class="th">Nominal</th><th class="th">Durasi</th><th class="th">Aktif s/d</th><th class="th">Metode</th><th class="th">Dicatat oleh</th></tr></thead>
      <tbody>
        {#each t.payments as p (p.id)}
          <tr>
            <td class="td whitespace-nowrap">{fmtDateTime(p.created_at)}</td>
            <td class="td">{p.plan}</td>
            <td class="td">{rupiah(p.amount)}</td>
            <td class="td">{p.months} bln</td>
            <td class="td">{fmtDate(p.period_end_after)}</td>
            <td class="td">{p.method}{#if p.reference}<div class="text-xs text-gray-500">{p.reference}</div>{/if}</td>
            <td class="td">{p.recorded_by}</td>
          </tr>
        {:else}
          <tr><td class="td text-gray-400" colspan="7">Belum ada</td></tr>
        {/each}
      </tbody>
    </table>
  </div>

  <Modal open={dialog === 'pay'} title="Catat Pembayaran" onClose={() => (dialog = null)}>
    <form onsubmit={(e) => { e.preventDefault(); submit('/payments', 'POST', payForm, 'Pembayaran dicatat, langganan diperpanjang'); }}>
      <p class="text-sm text-gray-500">Perpanjangan dihitung dari tanggal berakhir saat ini, atau dari hari ini kalau sudah lewat.</p>
      <label class="label" for="p-plan">Paket</label>
      <input id="p-plan" class="input" required placeholder="basic" bind:value={payForm.plan} />
      <label class="label" for="p-amount">Nominal (Rp)</label>
      <input id="p-amount" class="input" type="number" min="1" step="1" required bind:value={payForm.amount} />
      <label class="label" for="p-months">Durasi (bulan)</label>
      <input id="p-months" class="input" type="number" min="1" max="36" required bind:value={payForm.months} />
      <label class="label" for="p-method">Metode</label>
      <select id="p-method" class="input" bind:value={payForm.method}>
        <option value="transfer">Transfer bank</option><option value="cash">Tunai</option><option value="lainnya">Lainnya</option>
      </select>
      <label class="label" for="p-ref">No. referensi / bukti</label>
      <input id="p-ref" class="input" bind:value={payForm.reference} />
      {#if formError}<p class="mt-3 text-sm text-danger-700">{formError}</p>{/if}
      <div class="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onclick={() => (dialog = null)}>Batal</Button>
        <Button type="submit" loading={saving}>Simpan</Button>
      </div>
    </form>
  </Modal>

  <Modal open={dialog === 'sub'} title="Atur Langganan" onClose={() => (dialog = null)}>
    <form onsubmit={(e) => { e.preventDefault(); submit('/subscription', 'PUT', subForm, 'Langganan diperbarui (efek ≤30 detik)'); }}>
      <p class="text-sm text-gray-500">Untuk set trial atau koreksi tanggal tanpa pembayaran. Tanggal lampau langsung memicu read-only / suspend.</p>
      <label class="label" for="s-plan">Paket</label>
      <input id="s-plan" class="input" required bind:value={subForm.plan} />
      <label class="label" for="s-end">Berakhir (23:59 WITA)</label>
      <input id="s-end" class="input" type="date" required bind:value={subForm.periodEnd} />
      <label class="label" for="s-grace">Masa tenggang read-only (hari)</label>
      <input id="s-grace" class="input" type="number" min="0" max="90" required bind:value={subForm.graceDays} />
      {#if formError}<p class="mt-3 text-sm text-danger-700">{formError}</p>{/if}
      <div class="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onclick={() => (dialog = null)}>Batal</Button>
        <Button type="submit" loading={saving}>Simpan</Button>
      </div>
    </form>
  </Modal>

  <Modal open={dialog === 'suspend'} title="Suspend {t.name}" onClose={() => (dialog = null)}>
    <form onsubmit={(e) => { e.preventDefault(); submit('/suspend', 'POST', suspendForm, 'Tenant di-suspend (efek ≤30 detik)'); }}>
      <p class="text-sm">Semua akses API tenant ditolak (503) sampai di-resume. Data tidak dihapus.</p>
      <label class="label" for="x-reason">Alasan (ditampilkan ke user tenant)</label>
      <input id="x-reason" class="input" required maxlength="500" bind:value={suspendForm.reason} />
      {#if formError}<p class="mt-3 text-sm text-danger-700">{formError}</p>{/if}
      <div class="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onclick={() => (dialog = null)}>Batal</Button>
        <Button type="submit" variant="danger" loading={saving}>Suspend</Button>
      </div>
    </form>
  </Modal>

  <Modal open={dialog === 'resume'} title="Resume {t.name}" size="sm" onClose={() => (dialog = null)}>
    <p class="text-sm">Aktifkan kembali akses tenant? Status tetap mengikuti tanggal langganan.</p>
    {#if formError}<p class="mt-3 text-sm text-danger-700">{formError}</p>{/if}
    <div class="mt-5 flex justify-end gap-2">
      <Button variant="secondary" onclick={() => (dialog = null)}>Batal</Button>
      <Button variant="success" loading={saving} onclick={() => submit('/resume', 'POST', {}, 'Tenant aktif kembali (efek ≤30 detik)')}>Resume</Button>
    </div>
  </Modal>

  <Modal open={provisionResult !== null} title={provisionResult?.error ? 'Provisioning berhenti' : 'Provisioning selesai'} onClose={() => (provisionResult = null)}>
    {#if provisionResult}<ProvisionResultView result={provisionResult} />{/if}
    <div class="mt-5 flex justify-end"><Button onclick={() => (provisionResult = null)}>Tutup</Button></div>
  </Modal>
{/if}

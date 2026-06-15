let syncInterval: ReturnType<typeof setInterval> | null = null;

export function startAutoSync() {
  if (syncInterval) return;

  const SYNC_INTERVAL = 2 * 60 * 1000; // 2 minutes
  const BASE_URL = process.env.NEXTAUTH_URL || 'http://localhost:3000';
  const CRON_SECRET = process.env.CRON_SECRET || 'auto-sync-secret';

  console.log('[auto-sync] Starting auto-sync every 2 minutes (all types)');

  syncInterval = setInterval(async () => {
    try {
      const res = await fetch(`${BASE_URL}/api/cron/sync?secret=${CRON_SECRET}&type=all`, {
        signal: AbortSignal.timeout(120000),
      });
      const data = await res.json();
      const msgs = data.messenger?.results?.reduce((s: number, r: { newMessages?: number }) => s + (r.newMessages || 0), 0) || 0;
      const leads = data.messenger?.newLeads || 0;
      const analytics = data.analytics?.results?.length || 0;
      const ads = data.ads?.results?.length || 0;
      console.log(`[auto-sync] messenger=${msgs}msg/${leads}leads, analytics=${analytics}pages, ads=${ads}accounts`);
    } catch (e) {
      console.error('[auto-sync] Error:', e instanceof Error ? e.message : e);
    }
  }, SYNC_INTERVAL);

  setTimeout(async () => {
    try {
      await fetch(`${BASE_URL}/api/cron/sync?secret=${CRON_SECRET}&type=all`, {
        signal: AbortSignal.timeout(120000),
      });
      console.log('[auto-sync] Initial sync complete');
    } catch (e) {
      console.error('[auto-sync] Initial sync error:', e instanceof Error ? e.message : e);
    }
  }, 10000);
}

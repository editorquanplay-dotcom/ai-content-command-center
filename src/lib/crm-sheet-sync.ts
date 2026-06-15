import { prisma } from '@/lib/prisma';

const CRM_SHEET_RANGE = 'CRM_Customers!A:N';

function formatVNDate(date: Date) {
  const d = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return d.toISOString().replace('T', ' ').slice(0, 19);
}

export async function syncCustomersToSheet() {
  const apiKey = process.env.GOOGLE_API_KEY;
  const sheetId = process.env.CRM_SHEET_ID || process.env.CONTENT_SHEET_ID;

  if (!apiKey || !sheetId) {
    console.log('[crm-sync] Missing GOOGLE_API_KEY or CRM_SHEET_ID');
    return { ok: false, error: 'Missing config' };
  }

  const unsyncedCustomers = await prisma.customer.findMany({
    where: { sheetSynced: false },
    include: { purchases: { orderBy: { purchaseAt: 'desc' }, take: 5 } },
    take: 50,
  });

  if (!unsyncedCustomers.length) return { ok: true, synced: 0 };

  const rows = unsyncedCustomers.map((c) => [
    c.id,
    c.name,
    c.phone || '',
    c.email || '',
    c.age ? String(c.age) : '',
    c.gender || '',
    c.address || '',
    c.city || '',
    c.stage,
    c.source || '',
    c.tags.join(', '),
    Number(c.totalSpent).toLocaleString('vi-VN'),
    String(c.orderCount),
    formatVNDate(c.createdAt),
  ]);

  try {
    // Ensure CRM sheet tab exists
    await ensureCrmSheet(sheetId, apiKey);

    const url = `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${CRM_SHEET_RANGE}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS&key=${apiKey}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ values: rows }),
    });

    if (!res.ok) {
      const err = await res.text().catch(() => '');
      console.log('[crm-sync] Sheet append failed:', res.status, err.slice(0, 200));
      return { ok: false, error: `Sheet API ${res.status}` };
    }

    // Mark as synced
    await prisma.customer.updateMany({
      where: { id: { in: unsyncedCustomers.map((c) => c.id) } },
      data: { sheetSynced: true },
    });

    console.log(`[crm-sync] Synced ${unsyncedCustomers.length} customers to Sheet`);
    return { ok: true, synced: unsyncedCustomers.length };
  } catch (error) {
    console.log('[crm-sync] Error:', error instanceof Error ? error.message : String(error));
    return { ok: false, error: String(error) };
  }
}

async function ensureCrmSheet(sheetId: string, apiKey: string) {
  const checkUrl = `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}?fields=sheets.properties.title&key=${apiKey}`;
  const res = await fetch(checkUrl);
  if (!res.ok) return;

  const data = await res.json();
  const sheets = data.sheets?.map((s: any) => s.properties.title) || [];

  if (!sheets.includes('CRM_Customers')) {
    // Add header row to new sheet
    const headerUrl = `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/CRM_Customers!A1:N1:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS&key=${apiKey}`;
    await fetch(headerUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        values: [['ID', 'Tên', 'SĐT', 'Email', 'Tuổi', 'Giới tính', 'Địa chỉ', 'Thành phố', 'Giai đoạn', 'Nguồn', 'Tags', 'Tổng chi', 'Số đơn', 'Ngày tạo']],
      }),
    }).catch(() => {});
  }
}

export async function runAutoSync() {
  return syncCustomersToSheet();
}

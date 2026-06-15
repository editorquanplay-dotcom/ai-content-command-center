export async function callN8nPublishWebhook(payload: Record<string, unknown>) {
  const url = process.env.N8N_PUBLISH_WEBHOOK_URL;
  if (!url) throw new Error("Missing N8N_PUBLISH_WEBHOOK_URL");

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-app-secret": process.env.N8N_WEBHOOK_SECRET || "",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`n8n publish webhook failed: ${res.status} ${text}`);
  }

  return res.json().catch(() => ({ ok: true }));
}

export async function callN8nSheetSyncWebhook(payload: Record<string, unknown>) {
  const url = process.env.N8N_SHEET_SYNC_WEBHOOK_URL;
  if (!url) return { skipped: true, reason: "Missing N8N_SHEET_SYNC_WEBHOOK_URL" };

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-app-secret": process.env.N8N_WEBHOOK_SECRET || "",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) throw new Error(`n8n sheet sync webhook failed: ${res.status}`);
  return res.json().catch(() => ({ ok: true }));
}

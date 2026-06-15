const USER_MANAGEMENT_SHEET_ID = "1Wmf09o7JLUImkhA2db7V8GwAu6FGWjJPbOGanDJLhBQ";

type UserSyncData = {
  userId: string;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  provider?: string;
  parentId?: string | null;
  accountType?: string;
  contentSheetId?: string | null;
};

function formatVNDate(date: Date) {
  const d = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return d.toISOString().replace("T", " ").slice(0, 19);
}

function addDays(date: Date, days: number) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

export async function syncUserToManagementSheet(data: UserSyncData) {
  const apiKey = process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    console.log("[user-sync] No GOOGLE_API_KEY, skipping Sheet sync");
    return { ok: false, error: "No API key" };
  }

  const now = new Date();
  const trialEnd = addDays(now, 7);

  const row = [
    data.userId,
    data.name || "",
    data.email || "",
    data.phone || "",
    data.provider || "credentials",
    formatVNDate(now),
    formatVNDate(trialEnd),
    data.accountType || "trial",
    "active",
    data.parentId || "",
    data.contentSheetId || "",
    "",
  ];

  try {
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${USER_MANAGEMENT_SHEET_ID}/values/Sheet1!A:L:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS&key=${apiKey}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ values: [row] }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.log("[user-sync] Sheet append failed:", res.status, errText.slice(0, 200));
      return { ok: false, error: `Sheet API ${res.status}` };
    }

    console.log("[user-sync] User synced to Sheet:", data.email || data.phone || data.userId);
    return { ok: true };
  } catch (error) {
    console.log("[user-sync] Error:", error instanceof Error ? error.message : String(error));
    return { ok: false, error: String(error) };
  }
}

export async function createUserContentSheet(userId: string, userName: string, userEmail: string) {
  const webappUrl = process.env.CONTENT_WEBAPP_URL;
  const secret = process.env.CONTENT_WEBAPP_SECRET;
  if (!webappUrl) {
    console.log("[user-sheet] No CONTENT_WEBAPP_URL configured");
    return { ok: false, error: "No webapp URL" };
  }

  try {
    const res = await fetch(webappUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "CREATE_USER_SHEET",
        secret: secret || "",
        userId,
        userName: userName || userEmail || userId,
        userEmail,
        templateSheetId: process.env.CONTENT_SHEET_ID || "12X7PWEpE6ktR7K51xxd3a8AV6qv26sVAgEebJmKx4sw",
      }),
    });

    const data = await res.json().catch(() => ({ ok: false }));
    if (data.ok && data.sheetId) {
      console.log("[user-sheet] Created content sheet for", userId, ":", data.sheetId);

      syncUserToManagementSheet({
        userId,
        name: userName,
        email: userEmail,
        provider: "system",
        accountType: "official",
        contentSheetId: data.sheetId,
      }).catch(() => null);

      return { ok: true, sheetId: data.sheetId, sheetUrl: data.sheetUrl };
    }

    console.log("[user-sheet] Create sheet failed:", JSON.stringify(data).slice(0, 200));
    return { ok: false, error: data.error || "Failed to create sheet" };
  } catch (error) {
    console.log("[user-sheet] Error:", error instanceof Error ? error.message : String(error));
    return { ok: false, error: String(error) };
  }
}

export async function readUserFromManagementSheet(userId: string) {
  const apiKey = process.env.GOOGLE_API_KEY;
  if (!apiKey) return null;

  try {
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${USER_MANAGEMENT_SHEET_ID}/values/Sheet1!A:L?key=${apiKey}`;
    const res = await fetch(url);
    if (!res.ok) return null;

    const data = await res.json();
    const rows = data.values || [];
    if (rows.length < 2) return null;

    const headers = rows[0] as string[];
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i] as string[];
      if (row[0] === userId) {
        const obj: Record<string, string> = {};
        headers.forEach((h, idx) => { obj[h] = row[idx] || ""; });
        return obj;
      }
    }
    return null;
  } catch {
    return null;
  }
}

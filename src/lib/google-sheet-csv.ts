export type SheetObjectRow = Record<string, string>;

export function normalizeSheetKey(value: string) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function parseCsv(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let insideQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const char = csvText[i];
    const next = csvText[i + 1];

    if (char === '"' && insideQuotes && next === '"') {
      cell += '"';
      i++;
      continue;
    }

    if (char === '"') {
      insideQuotes = !insideQuotes;
      continue;
    }

    if (char === "," && !insideQuotes) {
      row.push(cell);
      cell = "";
      continue;
    }

    if ((char === "\n" || char === "\r") && !insideQuotes) {
      if (char === "\r" && next === "\n") i++;
      row.push(cell);
      cell = "";
      if (row.some((value) => String(value).trim() !== "")) rows.push(row);
      row = [];
      continue;
    }

    cell += char;
  }

  row.push(cell);
  if (row.some((value) => String(value).trim() !== "")) rows.push(row);
  return rows;
}

export function rowsToObjects(rows: string[][]): SheetObjectRow[] {
  if (rows.length < 2) return [];
  const headers = rows[0].map((item) => String(item || "").trim());

  return rows.slice(1).map((values) => {
    const row: SheetObjectRow = {};
    headers.forEach((header, index) => {
      if (!header) return;
      row[header] = String(values[index] || "").trim();
    });
    return row;
  });
}

export function firstValue(row: SheetObjectRow, keys: string[]) {
  for (const key of keys) {
    if (row[key] !== undefined && String(row[key]).trim() !== "") return String(row[key]).trim();

    const normalizedKey = normalizeSheetKey(key);
    const foundKey = Object.keys(row).find((item) => normalizeSheetKey(item) === normalizedKey);
    if (foundKey && String(row[foundKey]).trim() !== "") return String(row[foundKey]).trim();
  }
  return "";
}

async function fetchCsv(url: string) {
  const response = await fetch(url, { cache: "no-store" });

  if (!response.ok) {
    throw new Error(
      `Cannot read Google Sheet. Status: ${response.status}. Check sharing permission or use n8n/AppScript proxy.`
    );
  }

  return response.text();
}

export async function readGoogleSheetCsvByGid(sheetId: string, gid: string) {
  const csvUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${gid}`;
  const csvText = await fetchCsv(csvUrl);
  return rowsToObjects(parseCsv(csvText));
}

export async function readGoogleSheetCsvByName(sheetId: string, sheetName: string) {
  const csvUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheetName)}`;
  const csvText = await fetchCsv(csvUrl);
  return rowsToObjects(parseCsv(csvText));
}
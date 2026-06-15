# Runtime error fixes - Calendar and Content Library

## Fixed errors

### 1. Calendar page crashed when `DATABASE_URL` was missing

Old behavior:

```text
Invalid prisma.schedule.findMany() invocation
Environment variable not found: DATABASE_URL
```

New behavior:

- `/calendar` no longer crashes.
- If `DATABASE_URL` is missing, the page shows a setup notice and an empty schedule list.
- After adding `DATABASE_URL`, the page reads PostgreSQL normally.

### 2. Content Library showed red error when `CONTENT_SHEET_ID` was missing

Old behavior:

```text
Missing CONTENT_SHEET_ID in .env
```

New behavior:

- `/content-library` no longer fails with a 500 error.
- API returns `ok: true` with `warning` and empty data.
- UI shows a yellow setup warning instead of a red crash/error.

## Required `.env`

Copy `.env.example` to `.env`, or add at least:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/ai_content?schema=public"
CONTENT_SHEET_ID="12X7PWEpE6ktR7K51xxd3a8AV6qv26sVAgEebJmKx4sw"
CONTENT_CALENDAR_GID="414520487"
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="replace-with-a-random-secret"
```

## Verify

```powershell
node scripts/check-runtime-env.js
node scripts/audit-workspace-routes.js
```

Then restart:

```powershell
Remove-Item -Recurse -Force ".\.next" -ErrorAction SilentlyContinue
npm run dev
```

# AI Content Workspace - Handoff FINAL

## Má»¥c tiÃªu
App táº¡o content AI, quáº£n lÃ½ kÃªnh, Ä‘á»“ng bá»™ Google Sheet, cháº¡y Ä‘Äƒng bÃ i qua n8n vÃ  Apps Script.

## Luá»“ng Ä‘Ã£ cháº¡y thÃ´ng
App /account/channels
â†’ POST /api/channel-settings
â†’ n8n webhook app-channel-upsert
â†’ Apps Script upsert_channel
â†’ Google Sheet Quáº£n lÃ½ Page
â†’ tá»± táº¡o sheet con theo tÃªn kÃªnh.

## n8n workflow chuáº©n
Webhook
â†’ Normalize Channel Payload
â†’ Call Apps Script - Upsert Channel
â†’ Build Response
â†’ Respond to Webhook

KhÃ´ng ná»‘i node Google Sheets trá»±c tiáº¿p vÃ o luá»“ng chÃ­nh.

## Google Sheet
Spreadsheet ID:
12X7PWEpE6ktR7K51xxd3a8AV6qv26sVAgEebJmKx4sw

Sheet chÃ­nh:
- Quáº£n lÃ½ Page
- Calendar page
- Dashboard
- Sync_Debug
- Sheet con theo tÃªn kÃªnh

## Apps Script
Action chÃ­nh:
- upsert_channel
- ensure_channel_sheet
- sync_all
- normalize_validations

Quy táº¯c:
- upsert_channel chá»‰ cáº­p nháº­t Quáº£n lÃ½ Page vÃ  táº¡o sheet con
- KhÃ´ng sync_all khi chá»‰ thÃªm kÃªnh
- sync_all chá»‰ gá»i khi cÃ³ ná»™i dung tháº­t

## .env cáº§n cÃ³
N8N_BASE_URL="https://hoctoanchuong1.io.vn"
N8N_CHANNEL_UPSERT_WEBHOOK_URL="https://hoctoanchuong1.io.vn/webhook/app-channel-upsert"
N8N_WEBHOOK_SECRET="dev-n8n-secret-123456"

CONTENT_SHEET_ID="12X7PWEpE6ktR7K51xxd3a8AV6qv26sVAgEebJmKx4sw"
CHANNEL_SETTINGS_SHEET_GID="457301490"
CONTENT_CALENDAR_SHEET_NAME="Calendar page"
CHANNEL_SETTINGS_SHEET_NAME="Quáº£n lÃ½ Page"

## Lá»—i Ä‘Ã£ sá»­a
Frontend /account/channels bÃ¡o:
Cannot read properties of null (reading 'reset')

NguyÃªn nhÃ¢n:
Component gá»i form.reset() trÃªn form ref null hoáº·c sau khi form unmount/re-render.

CÃ¡ch sá»­a:
Thay form reset báº±ng React state:
setForm(EMPTY_FORM)
KhÃ´ng dÃ¹ng formRef.current.reset().

## Test API
POST:
http://localhost:3000/api/channel-settings

Body:
{
  "channel_name": "Test Channel From App UI 2",
  "platform": "facebook_page",
  "channel_id": "555444334",
  "page_id": "555444334",
  "token": "demo-token-from-app-ui-2"
}

Káº¿t quáº£ Ä‘Ãºng:
- App khÃ´ng cÃ²n bÃ¡o lá»—i reset
- n8n execution xanh
- Quáº£n lÃ½ Page cÃ³ dÃ²ng má»›i
- ná»n táº£ng = Fanpage chÃ­nh
- token cÃ³ dá»¯ liá»‡u
- sheet con Ä‘Æ°á»£c táº¡o

## BÆ°á»›c tiáº¿p theo
Sau khi module CÃ i Ä‘áº·t kÃªnh á»•n:
1. Táº¡o API Ä‘á»c Master Sheet.
2. Táº¡o Content Studio.
3. User chá»n kÃªnh.
4. App Ä‘á»c Master Sheet theo kÃªnh.
5. AI táº¡o content.
6. Ghi content vÃ o sheet con.
7. Gá»i Apps Script action sync_all.
8. Calendar page cáº­p nháº­t.
9. /content Ä‘á»c Calendar page.
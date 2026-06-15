# AI Content Command Center - Auto Publish V59 (upgrade tu V58)
# Tai lieu tong hop he thong & huong dan trien khai

> File nay mo ta TOAN BO he thong auto-publish da xay dung, trang thai hien tai,
> va cac buoc can thuc hien. Bat ky AI session nao doc file nay deu co the tiep tuc
> cong viec ma khong can hoi lai.

---

## 1. TONG QUAN HE THONG

### 1.1 Muc tieu
Xay dung he thong dang bai tu dong da nen tang (Facebook Page, Facebook Profile,
TikTok, YouTube, Instagram, LinkedIn) ma:
- Nguoi dung CHI thao tac tren web app (nhap credentials, len lich)
- KHONG can cau hinh tung kenh trong n8n
- Credentials luu trong Google Sheet, truyen qua payload den n8n
- n8n chi lam HTTP Request voi token/cookie tu payload

### 1.2 Kien truc

```
WEB APP (app.wherewindsmeetvn.store)
  |
  | Nguoi dung nhap ID/Token/Cookie tai /channels
  v
GOOGLE SHEET "Quan ly Page" (CONTENT_SHEET_ID)
  |
  | Cron workflow doc due posts moi 5 phut
  v
N8N CRON V58 (ai-content-scheduled-cron-v58)
  |
  | GET /api/publish/scheduled -> lay danh sach bai can dang
  | POST /api/publish -> goi tung bai
  v
N8N PUBLISH V58 (ai-content-auto-publish-v58)
  |
  | Nhan payload voi token/cookie tu app
  | Route theo platform -> HTTP Request den API tuong ung
  v
FACEBOOK / TIKTOK / YOUTUBE / INSTAGRAM / LINKEDIN API
```

### 1.3 Thong tin server

| Muc | Gia tri |
|-----|---------|
| Web App URL | https://app.wherewindsmeetvn.store |
| Server IP | 163.44.192.130 |
| App path tren server | /var/www/ai-content-app/ai-content-command-center-final |
| n8n URL | https://hoctoanchuong1.io.vn |
| n8n Webhook URL | https://hoctoanchuong1.io.vn/webhook/app-publish |
| Google Sheet ID | 12X7PWEpE6ktR7K51xxd3a8AV6qv26sVAgEebJmKx4sw |
| Sheet "Quan ly Page" GID | 457301490 |
| Sheet "Calendar page" GID | 414520487 |
| N8N_WEBHOOK_SECRET | dev-n8n-secret-123456 |

### 1.4 Rang buoc bao mat
> "Nhung ma dang cai dat van phai giu nguyen, chi thuc hien thay doi khong lien quan den ket noi"
- KHONG thay doi bat ky credential/connection nao da co trong n8n
- KHONG thay doi cau hinh .env lien quan den ket noi hien tai
- Chi THEM moi, khong sua doi

---

## 2. CAC FILE DA THAY DOI

### 2.1 Files Next.js (da hoan thanh, da build thanh cong)

| File | Thay doi |
|------|----------|
| `src/lib/channel-settings.ts` | Them `hasCookie`, `cookieHint`, `cookieStatus` vao type ChannelSetting. Them ham `getCookie()`. Cap nhat `normalizeChannel()` xu ly cookie platforms (facebook_profile, tiktok) |
| `src/lib/publish-automation.ts` | Them `cookie: string` vao DuePublishItem. Them `readCookie()`. Cap nhat `getDuePublishItems()` doc cookie. Cap nhat `canPublishItem()` cho phep cookie platforms. Them `instagram`, `linkedin` vao `normalizePublishPlatform` va `getPlatformStatusColumn` |
| `src/app/api/publish/route.ts` | Them `cookie: z.string().optional().default('')` vao PublishSchema |
| `src/app/api/publish/scheduled/route.ts` | Khong thay doi (da co san) |
| `src/app/api/channel-settings/route.ts` | Them doc `cookie` tu POST body, gui trong payload den n8n |
| `src/app/(workspace)/channels/page.tsx` | VIET LAI HOAN TOAN: Dynamic form theo platform, huong dan per-platform, Cookie textarea cho FB Profile/TikTok, Auth column thong minh |
| `src/app/admin/page.tsx` | Them `export const dynamic = "force-dynamic"` (fix build error) |
| `src/app/api/dashboard/overview/route.ts` | Them `export const dynamic = "force-dynamic"` (fix build error) |

### 2.2 Workflow n8n (CAN IMPORT VAO N8N)

| File | Mo ta |
|------|-------|
| `workflows/n8n/ai-content-auto-publish-v58.json` | 24 nodes, webhook tai /app-publish, xu ly 6 nen tang. responseMode=responseNode. KHONG can credential n8n |
| `workflows/n8n/ai-content-scheduled-cron-v58.json` | Cron moi 5 phut, GET /api/publish/scheduled, split posts, POST /api/publish |

### 2.3 Files KHONG thay doi (giu nguyen)
- `src/lib/n8n.ts` — ham `callN8nPublishWebhook()`
- `.env` — tat ca bien moi truong
- Tat ca credential/connection trong n8n

---

## 3. TRANG THAI HIEN TAI (cap nhat 2026-06-05)

### 3.1 Da hoan thanh
- [x] Code Next.js: tat ca file da viet xong
- [x] Build local: `npm run build` thanh cong (39/41 static + 2 dynamic)
- [x] TypeScript check: 0 loi moi (4 loi cu khong lien quan: pdf-parse, audit.ts, memory.ts)
- [x] V58 workflow JSON: da tao xong
- [x] V58 cron JSON: da tao xong

### 3.2 Dang thuc hien / Can lam
- [ ] **Upload code len server** — da upload nhung chua build
- [ ] **Tim dung PM2 process name** — `pm2 list` de xem ten process
- [ ] **npm run build tren server** — can build lai sau khi upload code moi
- [ ] **PM2 restart** — restart dung process name
- [ ] **Them cot "Cookie" vao Google Sheet** — tab "Quan ly Page"
- [ ] **Import V58 Publish workflow vao n8n** — file: ai-content-auto-publish-v58.json
- [ ] **Import V58 Cron workflow vao n8n** — file: ai-content-scheduled-cron-v58.json
- [ ] **Activate V58 workflows**
- [ ] **Deactivate V57 workflow cu** (khong xoa)
- [ ] **Test webhook** — curl POST den /webhook/app-publish
- [ ] **Test giao dien /channels**
- [ ] **Test dang bai that 1 nen tang**

### 3.3 Loi dang gap
1. **PM2 process not found**: Chay `pm2 list` de tim ten process dung. Co the ten la `ai-content`, `app`, `nextjs`, hoac ten khac
2. **curl webhook tra ve rong**: V58 workflow CHUA duoc import vao n8n. Can import file JSON truoc

---

## 4. HUONG DAN TUNG BUOC (thu tu thuc hien)

### Buoc 1: Tim PM2 process name
```bash
pm2 list
```
Ghi nho ten process (cot "name"). VD: `app`, `ai-content`, `nextjs`...

### Buoc 2: Build app tren server
```bash
cd /var/www/ai-content-app/ai-content-command-center-final
npm install
npm run build
```
Ket qua mong doi: khong co loi, hien "Generating static pages" thanh cong.

Neu gap loi Prisma:
```bash
npx prisma generate
npm run build
```

### Buoc 3: Restart PM2
```bash
# Thay "TEN_PROCESS" bang ten that tu buoc 1
pm2 restart TEN_PROCESS

# Hoac restart tat ca
pm2 restart all

# Neu chua co process nao, tao moi:
pm2 start npm --name "ai-content" -- start
pm2 save
```

### Buoc 4: Kiem tra app chay dung
```bash
curl -s http://localhost:3000/api/channel-settings | head -100
```
Phai tra ve JSON voi `"ok": true` va danh sach kenh.

### Buoc 5: Them cot "Cookie" vao Google Sheet
1. Mo: https://docs.google.com/spreadsheets/d/12X7PWEpE6ktR7K51xxd3a8AV6qv26sVAgEebJmKx4sw
2. Chon tab "Quan ly Page"
3. Them cot "Cookie" (header chinh xac la `Cookie`, chu C hoa)
4. Vi tri: bat ky (nen canh cot Token)

### Buoc 6: Import V58 workflows vao n8n
1. Mo: https://hoctoanchuong1.io.vn
2. Menu > Add Workflow > Import from File
3. Chon `workflows/n8n/ai-content-auto-publish-v58.json`
4. Kiem tra 24 nodes hien thi dung > **Activate** (toggle ON)
5. Tiep tuc: Add Workflow > Import from File
6. Chon `workflows/n8n/ai-content-scheduled-cron-v58.json`
7. **Activate** (toggle ON)

### Buoc 7: Deactivate workflow cu
1. Tim workflow V57 hoac workflow publish cu
2. Toggle OFF (KHONG xoa, giu backup)

### Buoc 8: Test webhook
```bash
curl -s -X POST https://hoctoanchuong1.io.vn/webhook/app-publish \
  -H "Content-Type: application/json" \
  -d '{
    "post_id": "TEST-001",
    "platform": "facebook_page",
    "channel_id": "123456",
    "token": "test-fake-token",
    "message": "Hello from V58 test",
    "media_type": "text"
  }'
```

**Ket qua dung**: JSON response (khong rong), vi du:
```json
{"ok":false,"error":"...","post_id":"TEST-001","platform":"facebook_page","statusCode":400}
```

**Ket qua sai**: response rong hoac timeout -> workflow chua active

### Buoc 9: Test giao dien web
Mo: https://app.wherewindsmeetvn.store/channels
- Thay stats cards (Tong kenh, Da ket noi, Can cap nhat, Nen tang)
- Thay bang kenh nhom theo nen tang
- Bam "+ Them kenh moi" -> form thay doi theo nen tang da chon
- Chon "Facebook ca nhan" -> hien Cookie textarea
- Chon "Facebook Fanpage" -> hien ID + Token

### Buoc 10: Test dang bai that
Dung credentials that cua 1 nen tang:
```bash
# VD: Facebook Page
curl -s -X POST https://hoctoanchuong1.io.vn/webhook/app-publish \
  -H "Content-Type: application/json" \
  -d '{
    "post_id": "REAL-001",
    "platform": "facebook_page",
    "channel_id": "YOUR_REAL_PAGE_ID",
    "token": "YOUR_REAL_PAGE_ACCESS_TOKEN",
    "message": "Bai dang tu dong V58!",
    "media_type": "text"
  }'
```

---

## 5. CHI TIET KY THUAT TUNG NEN TANG

### 5.1 Facebook Fanpage
- API: Graph API v21.0
- Endpoint: `/{page-id}/feed` (text), `/photos` (image), `/videos` (video), `/video_reels` (reel)
- Auth: Page Access Token trong query param
- Credentials can: Page ID + Page Access Token (long-lived, 60 ngay)
- Cach lay token: developers.facebook.com > Graph API Explorer > chon Page > quyen pages_manage_posts, pages_read_engagement > Generate Token
- Long-lived token: GET /oauth/access_token?grant_type=fb_exchange_token&client_id={app_id}&client_secret={app_secret}&fb_exchange_token={short_token}

### 5.2 Facebook Ca nhan (Profile)
- Phuong phap: Cookie-based qua mbasic.facebook.com
- Luong: GET mbasic.facebook.com (voi Cookie header) -> extract fb_dtsg tu HTML -> POST form data den mbasic.facebook.com/composer
- Auth: Cookie string (lay tu F12 > Network > Headers > Cookie)
- Cookie can co: c_user, xs, datr (va cac cookie khac)
- Han che: chi ho tro text post, cookie het han can lay lai
- Khi cookie het han: n8n tra ve `{"ok":false,"error":"Cookie expired..."}`

### 5.3 TikTok
- Phuong phap V58: Official TikTok Content Posting API
- Endpoint: https://open.tiktokapis.com/v2/post/publish/video/init/
- Auth: Bearer token tu TikTok Developer
- BAT BUOC co media_url (video)
- Cach lay token: developers.tiktok.com > tao app > scope video.publish, video.upload > OAuth flow
- Cookie-based alternative: Can BotZVN node trong n8n (setup thu cong 1 lan)

### 5.4 YouTube
- API: YouTube Data API v3
- Endpoint: https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status
- Auth: Google OAuth Access Token (Bearer)
- V58 chi init resumable upload — full binary upload can them nodes
- Token het han sau 1 gio (can Refresh Token cho tu dong refresh - chua implement)
- Cach lay: console.cloud.google.com > bat YouTube Data API v3 > OAuth 2.0 Client > OAuth Playground

### 5.5 Instagram
- API: Instagram Graph API (qua Facebook)
- Luong 2 buoc:
  1. POST /{ig-user-id}/media (tao container) -> nhan container_id
  2. POST /{ig-user-id}/media_publish (publish container)
- Auth: Facebook Page Access Token (cung token voi FB Page)
- Can: IG Business/Creator account lien ket Facebook Page
- BAT BUOC co media_url (image hoac video)
- Lay IG User ID: GET /{page-id}?fields=instagram_business_account&access_token=xxx

### 5.6 LinkedIn
- API: LinkedIn UGC API
- Endpoint: https://api.linkedin.com/v2/ugcPosts
- Auth: Bearer OAuth 2.0 token (60 ngay)
- Cach lay: developer.linkedin.com > tao app > product "Share on LinkedIn" > OAuth scope w_member_social
- Person URN: GET /v2/me > id field > format "urn:li:person:{id}"
- He thong tu format: nhap "abc123" -> tu them "urn:li:person:abc123"

---

## 6. CAU TRUC V58 PUBLISH WORKFLOW (24 nodes)

```
Webhook Trigger (/app-publish, responseMode=responseNode)
  |
  v
Normalize Payload (Code node)
  - Validate input
  - Detect platform
  - Pre-build endpoint/body cho tung platform
  |
  v
Payload Valid? (If node)
  |-- NO --> Respond Error (400)
  |-- YES --> Is Facebook Page?
                |-- YES --> FB Page Publish (HTTP Request) --> Build Response --> Respond Result
                |-- NO --> Is Facebook Profile?
                            |-- YES --> FB Profile Get Page (GET mbasic) --> Extract fb_dtsg (Code)
                            |           --> FB Token Found? (If)
                            |               |-- YES --> FB Profile Post (POST mbasic) --> Build Response
                            |               |-- NO --> Respond Cookie Expired (401)
                            |-- NO --> Is TikTok?
                                        |-- YES --> TikTok Publish (HTTP) --> Build Response
                                        |-- NO --> Is YouTube?
                                                    |-- YES --> YouTube Upload Init (HTTP) --> Build Response
                                                    |-- NO --> Is Instagram?
                                                                |-- YES --> IG Create Container (HTTP)
                                                                |           --> IG Publish Container (HTTP)
                                                                |           --> Build Response
                                                                |-- NO --> Is LinkedIn?
                                                                            |-- YES --> LinkedIn Post (HTTP) --> Build Response
                                                                            |-- NO --> Respond Unsupported (400)
```

Build Response (Code node): Chuan hoa response tu tat ca platforms thanh format thong nhat:
```json
{
  "ok": true/false,
  "post_id": "...",
  "platform": "...",
  "externalPostId": "...",
  "publishedUrl": "...",
  "error": "...",
  "statusCode": 200
}
```

---

## 7. CAU TRUC V58 CRON WORKFLOW (6 nodes)

```
Every 5 Minutes (Schedule Trigger)
  |
  v
Fetch Due Posts (HTTP GET)
  URL: https://app.wherewindsmeetvn.store/api/publish/scheduled?limit=20
  Header: x-app-secret: dev-n8n-secret-123456
  |
  v
Has Due Posts? (If: items.length > 0)
  |-- YES --> Split Posts (SplitOut: items)
  |             |
  |             v
  |           Publish Each Post (HTTP POST)
  |             URL: https://app.wherewindsmeetvn.store/api/publish
  |             Header: x-app-secret: dev-n8n-secret-123456
  |             Body: {{ JSON.stringify($json) }}
  |
  |-- NO --> No Due Posts (NoOp)
```

Luu y: URLs hardcoded (khong dung $env vi n8n Variables la Enterprise-only).

---

## 8. ENV VARIABLES LIEN QUAN

```env
# n8n
N8N_BASE_URL="https://hoctoanchuong1.io.vn"
N8N_CHANNEL_UPSERT_WEBHOOK_URL="https://hoctoanchuong1.io.vn/webhook/app-channel-upsert"
N8N_PUBLISH_WEBHOOK_URL="https://hoctoanchuong1.io.vn/webhook/app-publish"
N8N_WEBHOOK_SECRET="dev-n8n-secret-123456"

# Google Sheet
CONTENT_SHEET_ID="12X7PWEpE6ktR7K51xxd3a8AV6qv26sVAgEebJmKx4sw"
CONTENT_CALENDAR_GID="414520487"
CONTENT_CALENDAR_SHEET_NAME="Calendar page"
CHANNEL_SETTINGS_SHEET_GID="457301490"
CHANNEL_SETTINGS_SHEET_NAME="Quan ly Page"
```

---

## 9. LOI DA GAP VA CACH XU LY

### 9.1 Pre-existing TypeScript errors (4 loi)
- `pdf-parse`: Property 'default' does not exist — loi type definition cua thu vien
- `audit.ts` (line 20): Record<string,unknown> khong gan duoc cho Prisma InputJsonValue
- `memory.ts` (line 33): Tuong tu audit.ts
- `src_files/` duplicate: file backup cu
**Xu ly**: Bo qua, khong anh huong build Next.js

### 9.2 V57 webhook tra ve rong
**Nguyen nhan**: responseMode=responseNode — neu Code node fail thi khong co response
**Xu ly**: V58 da fix bang cach code chua validation trong Normalize Payload

### 9.3 n8n $env khong kha dung
**Nguyen nhan**: n8n Variables la tinh nang Enterprise
**Xu ly**: V58 hardcoded URLs trong workflow JSON

### 9.4 Build fail: Prisma prerender
**Nguyen nhan**: /admin va /api/dashboard/overview thieu `export const dynamic = "force-dynamic"`
**Xu ly**: Da them vao ca 2 file

### 9.5 PM2 process not found
**Nguyen nhan**: Ten process khong dung
**Xu ly**: Chay `pm2 list` de tim ten that, hoac tao process moi:
```bash
pm2 start npm --name "ai-content" -- start
pm2 save
```

---

## 10. CHUA IMPLEMENT (TUONG LAI)

1. **YouTube full upload**: V58 chi init resumable upload. Can them node PUT binary + playlist add
2. **YouTube Refresh Token**: Auto-refresh khi access token het han
3. **TikTok cookie-based**: Can BotZVN node voi thu cong setup credential
4. **Carousel/Album**: Multi-image upload cho FB Page va Instagram
5. **Auto credential refresh**: Tu dong lam moi token khi sap het han
6. **Error notification**: Thong bao khi dang bai that bai (email/Telegram)
7. **Media upload**: Upload file truc tiep tu app (hien chi ho tro URL)

---

## 11. KIEM TRA NHANH SAU KHI DEPLOY

```bash
# 1. Kiem tra app chay
curl -s http://localhost:3000/api/channel-settings | python3 -m json.tool | head -20

# 2. Kiem tra scheduled endpoint
curl -s http://localhost:3000/api/publish/scheduled?limit=3 \
  -H "x-app-secret: dev-n8n-secret-123456" | python3 -m json.tool | head -20

# 3. Test webhook n8n
curl -s -X POST https://hoctoanchuong1.io.vn/webhook/app-publish \
  -H "Content-Type: application/json" \
  -d '{"post_id":"TEST","platform":"facebook_page","channel_id":"123","token":"test","message":"Hello","media_type":"text"}'

# 4. Test end-to-end (FB Page that)
curl -s -X POST https://hoctoanchuong1.io.vn/webhook/app-publish \
  -H "Content-Type: application/json" \
  -d '{"post_id":"REAL-001","platform":"facebook_page","channel_id":"REAL_PAGE_ID","token":"REAL_TOKEN","message":"Test V58!","media_type":"text"}'
```

---

*Tai lieu nay duoc tao ngay 2026-06-05. Cap nhat khi co thay doi.*

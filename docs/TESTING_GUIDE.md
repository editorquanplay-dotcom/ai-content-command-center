# Huong dan Test day du - AI Content Command Center

## 1. Khoi dong he thong

```bash
# Cai dependencies
npm install

# Generate Prisma client
npx prisma generate

# Migrate database (PostgreSQL phai chay)
npx prisma migrate dev

# Start app
npm run dev
```

Truy cap: http://localhost:3000

---

## 2. Test tung module

### 2.1 Dang ky / Dang nhap
- Truy cap http://localhost:3000/register -> tao tai khoan
- Hoac http://localhost:3000/login -> dang nhap

### 2.2 Dashboard (Tong quan)
- Sidebar -> Tong quan
- Kiem tra 4 stat blocks hien thi dung so lieu
- **Test clickable**: Bam vao tung block:
  - "Noi dung da tao" -> chuyen sang /content-studio
  - "Da len lich" -> chuyen sang /calendar
  - "Draft" -> chuyen sang /content-library
  - "Kenh co noi dung" -> chuyen sang /channels
- Kiem tra hover effect (block noi len, co shadow)

### 2.3 Cai dat API Key
- Sidebar -> Tai khoan -> Cai dat API AI
- **Test them key:**
  1. Chon provider: OpenAI
  2. Nhap API key thuc (hoac test key)
  3. Chon model tu dropdown "Model mac dinh"
  4. Bam "Luu"
  5. Xac nhan thong bao "Da luu va dong bo thanh cong."
- **Test dong bo Google Sheet:**
  - Sau khi luu, kiem tra sheet AI_API_KEYS co cap nhat
  - URL Sheet: Xem AI_KEYS_WEBAPP_URL trong .env
- **Test provider ben thu 3:**
  1. Chon provider "Woku Shop" hoac "OpenAI Compatible"
  2. Nhap Base URL: https://llm.wokushop.com/v1
  3. Nhap API key
  4. Nhap danh sach model vao textarea
  5. Chon model mac dinh tu dropdown
  6. Bam "Luu"

### 2.4 Ket noi kenh dang
- Sidebar -> Kenh dang
- **Test giao dien:**
  - Khong hien thi thong tin ky thuat (Google Sheet, gid)
  - Chi hien thi: tieu de, mo ta ngan gon, stat blocks, bang kenh
- **Test them kenh moi:**
  1. Bam "+ Them kenh moi"
  2. Nhap ten kenh, chon nen tang, nhap ID, token
  3. Bam "Them kenh"
  4. Xac nhan kenh xuat hien trong bang
- **Test sua kenh:**
  1. Bam "Sua" tren dong kenh can sua
  2. Cap nhat thong tin
  3. Bam "Luu thay doi"
- **Test xoa kenh:**
  1. Bam "Xoa" tren dong kenh
  2. Xac nhan bang cach bam "Xac nhan"
  3. Kenh bien mat khoi danh sach

### 2.5 Tao Content AI (Content Studio)
- Sidebar -> Tao content AI
- **Test tao noi dung:**
  1. Chon kenh dang
  2. Chon che do: tao 1 bai / tuan / thang
  3. Nhap chu de, muc tieu, doi tuong
  4. Bam tao
  5. Kiem tra AI tra ve content (title, caption, hashtags)
  6. Kiem tra response hien thi provider va model da dung

### 2.6 Master Content
- Sidebar -> Master Content
- **Test nhap tu mo ta:**
  1. Tab "Viet mo ta"
  2. Dan noi dung mo ta dai
  3. Bam phan tich
  4. AI tao nhieu drafts tu noi dung
- **Test nhap tu Google Doc:**
  1. Tab "Google Doc"
  2. Dan link Google Doc (phai public)
  3. Bam import
  4. Kiem tra: voi doc dai, he thong chia chunks va tao nhieu drafts
  5. Response tra ve `chunks_processed` > 1
- **Test bang noi dung:**
  - Cot hien thi: Kenh/Page, Muc tieu, Pillar, Angle, Chu de, Thu dang, Status, Thao tac
  - KHONG co cot "Nguon"
- **Test duyet draft:**
  1. Bam "Duyet" tren draft -> chuyen sang approved
  2. Bam "Xoa" -> xoa draft

### 2.7 Lich dang (Calendar)
- Sidebar -> Lich dang
- Kiem tra hien thi lich theo tuan/thang
- Kiem tra noi dung da schedule hien dung ngay

### 2.8 Kho noi dung (Content Library)
- Sidebar -> Kho noi dung
- Kiem tra danh sach noi dung da tao
- Loc theo trang thai: Draft, Approved, Posted

---

## 3. Test luong dang bai

### 3.1 Qua n8n workflow

**Buoc 1: Import workflow vao n8n**
1. Truy cap https://hoctoanchuong1.io.vn
2. Menu -> Workflows -> Import from File
3. Chon file `n8n-workflows/auto-publish-workflow.json`
4. Active workflow

**Buoc 2: Import cron workflow**
1. Import file `n8n-workflows/scheduled-publish-cron.json`
2. Cau hinh bien moi truong trong n8n:
   - `APP_BASE_URL` = http://localhost:3000 (hoac domain thuc)
   - `N8N_WEBHOOK_SECRET` = dev-n8n-secret-123456
3. Active workflow

**Buoc 3: Test thu cong**
```bash
# Test publish webhook
curl -X POST https://hoctoanchuong1.io.vn/webhook/app-publish \
  -H "Content-Type: application/json" \
  -H "x-n8n-secret: dev-n8n-secret-123456" \
  -d '{
    "platform": "facebook_page",
    "page_id": "YOUR_PAGE_ID",
    "message": "Test post tu AI Content App",
    "token": "YOUR_PAGE_TOKEN"
  }'
```

### 3.2 Qua HTTP truc tiep (Direct API)

**Test Facebook Fanpage:**
```bash
curl -X POST http://localhost:3000/api/publish \
  -H "Content-Type: application/json" \
  -d '{
    "method": "direct",
    "platform": "facebook_page",
    "page_id": "YOUR_PAGE_ID",
    "token": "YOUR_PAGE_ACCESS_TOKEN",
    "message": "Test tu AI Content App",
    "media_url": "https://example.com/image.jpg",
    "media_type": "photo"
  }'
```

**Test Facebook Album (nhieu anh):**
```bash
curl -X POST http://localhost:3000/api/publish \
  -H "Content-Type: application/json" \
  -d '{
    "method": "direct",
    "platform": "facebook_page",
    "page_id": "YOUR_PAGE_ID",
    "token": "YOUR_TOKEN",
    "message": "Album test",
    "media_type": "album",
    "album_photos": [
      "https://example.com/photo1.jpg",
      "https://example.com/photo2.jpg"
    ]
  }'
```

**Test TikTok:**
```bash
curl -X POST http://localhost:3000/api/publish \
  -H "Content-Type: application/json" \
  -d '{
    "method": "direct",
    "platform": "tiktok",
    "token": "YOUR_TIKTOK_TOKEN",
    "message": "Test TikTok #ai #content",
    "media_url": "https://example.com/video.mp4"
  }'
```

**Test YouTube:**
```bash
curl -X POST http://localhost:3000/api/publish \
  -H "Content-Type: application/json" \
  -d '{
    "method": "direct",
    "platform": "youtube",
    "token": "YOUR_YOUTUBE_OAUTH_TOKEN",
    "title": "Video test",
    "message": "Mo ta video",
    "media_url": "https://example.com/video.mp4",
    "privacy": "private"
  }'
```

**Test LinkedIn:**
```bash
curl -X POST http://localhost:3000/api/publish \
  -H "Content-Type: application/json" \
  -d '{
    "method": "direct",
    "platform": "linkedin",
    "token": "YOUR_LINKEDIN_TOKEN",
    "channel_id": "urn:li:person:YOUR_ID",
    "message": "Test LinkedIn post"
  }'
```

**Test Instagram:**
```bash
curl -X POST http://localhost:3000/api/publish \
  -H "Content-Type: application/json" \
  -d '{
    "method": "direct",
    "platform": "instagram",
    "channel_id": "YOUR_IG_USER_ID",
    "token": "YOUR_IG_TOKEN",
    "message": "Test IG #ai",
    "media_url": "https://example.com/photo.jpg"
  }'
```

### 3.3 Kiem tra API publish info
```bash
curl http://localhost:3000/api/publish
```
Tra ve danh sach nen tang, method, va loai media ho tro.

---

## 4. Kiem tra API endpoints

| Endpoint | Method | Muc dich |
|----------|--------|----------|
| /api/ai-keys | GET | Lay danh sach API keys + presets |
| /api/ai-keys | POST | Them/cap nhat API key |
| /api/ai-keys | DELETE | Xoa API key |
| /api/channel-settings | GET | Lay danh sach kenh |
| /api/channel-settings | POST | Them/sua kenh |
| /api/channel-settings | DELETE | Xoa kenh |
| /api/publish | GET | Xem nen tang ho tro |
| /api/publish | POST | Dang bai (n8n hoac direct) |
| /api/publish/scheduled | GET | Lay bai den lich dang |
| /api/content-studio/generate | POST | Tao content AI |
| /api/content-studio/channels | GET | Lay kenh cho content studio |
| /api/master-content/import-doc | POST | Import Google Doc |
| /api/dashboard/stats | GET | Thong ke dashboard |

---

## 5. Luu y quan trong

### Token can thiet cho tung nen tang:
- **Facebook Page**: Page Access Token (long-lived, khong het han)
- **Facebook ca nhan**: User Access Token + quyen publish_to_groups
- **TikTok**: OAuth token tu TikTok Developer App (scope: video.publish)
- **YouTube**: OAuth 2.0 token (scope: youtube.upload)
- **LinkedIn**: OAuth 2.0 token (scope: w_member_social)
- **Instagram**: Instagram Graph API token (qua Facebook Business)

### Cau hinh n8n:
- Tao credential cho tung nen tang trong n8n
- Hoac gui token truc tiep qua payload (test mode)
- BotZ VN node: cai tu n8n community nodes neu co

### Bao mat:
- KHONG luu token trong code
- Su dung AES-256-GCM ma hoa API keys trong database
- Token chi gui qua HTTPS
- Trong production, token nen luu trong n8n credentials hoac database ma hoa

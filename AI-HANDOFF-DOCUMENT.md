# AI Content Command Center - Tài liệu bàn giao cho AI

> **Mục đích**: File này chứa toàn bộ ngữ cảnh, trạng thái hiện tại, kết quả test, và định hướng tiếp theo để bất kỳ AI nào cũng có thể tiếp tục công việc mà không cần hỏi lại.

---

## 1. TỔNG QUAN HỆ THỐNG

### Kiến trúc
- **App**: Next.js 14 + PostgreSQL + Prisma + NextAuth
- **Automation**: n8n (Docker container, port 5678)
- **Hosting**: VPS IP `163.44.192.130`
- **Domain app**: `https://app.wherewindsmeetvn.store/`
- **Domain n8n**: `https://hoctoanchuong1.io.vn`
- **PM2 process**: `ai-content-app` (id 4)
- **Server path**: `/var/www/ai-content-app/ai-content-command-center-final`

### Luồng tự động đăng bài
```
Google Sheet (Calendar) → App đọc bài đến lịch → POST webhook n8n → n8n xử lý → Đăng lên nền tảng
```

**Webhook endpoint**: `POST https://hoctoanchuong1.io.vn/webhook/app-publish`

**Payload mẫu**:
```json
{
  "post_id": "POST-001",
  "platform": "facebook_page",
  "channel_id": "178545214283555",
  "token": "EAFio8FdZBCZC...",
  "message": "Nội dung bài viết",
  "media_url": "https://...",
  "format": "video",
  "google_api_key": "AIzaSy..."
}
```

### Các file quan trọng
| File | Mô tả |
|------|--------|
| `workflows/n8n/ai-content-auto-publish-v60.json` | Workflow n8n hiện tại (đã import vào n8n) |
| `workflows/n8n/ai-content-auto-publish-v59.json` | Workflow cũ (chỉ FB Page, đã hoạt động) |
| `src/lib/publish-automation.ts` | Logic đọc bài từ Sheet, phát hiện platform, gửi webhook |
| `src/lib/channel-settings.ts` | Đọc cấu hình kênh từ Google Sheet |
| `src/lib/content-sheet-sync.ts` | Đồng bộ kết quả đăng bài về Sheet |
| `.env` | Biến môi trường (xem bên dưới) |

### Biến môi trường quan trọng
```
N8N_BASE_URL="https://hoctoanchuong1.io.vn"
N8N_PUBLISH_WEBHOOK_URL="https://hoctoanchuong1.io.vn/webhook/app-publish"
N8N_WEBHOOK_SECRET="dev-n8n-secret-123456"
CONTENT_SHEET_ID="12X7PWEpE6ktR7K51xxd3a8AV6qv26sVAgEebJmKx4sw"
GOOGLE_API_KEY=AIzaSyCjfzpZSc5etPlLDRJg6bc2N1CAZmXDX_k
```

---

## 2. TRẠNG THÁI TỪNG NỀN TẢNG

### 2.1 Facebook Page ✅ HOÀN THÀNH

**Tất cả định dạng đều hoạt động:**
- Text: `POST /{page_id}/feed` + `message` + `access_token`
- Image: `POST /{page_id}/photos` + `url` + `caption`
- Album (từ Drive folder): Drive API v3 list files → upload từng ảnh unpublished → merge IDs → publish album
- Video dài: `POST /{page_id}/videos` + `file_url` + `description`
- Video Reel: Dùng cùng endpoint `/videos` (KHÔNG dùng `/video_reels` vì yêu cầu 3 bước phức tạp)

**Thông tin xác thực:**
- Page Token: `EAFio8FdZBCZCMBRhI31zBSdaAJYP2ZAs6G6ZC8JKiu74CPwWxE8ZAy4kPLI7cXJ8MqNVgIZCdqhNBX2LKuqAsuBSWZBLXfwvDC1BBzloj4Ng5ZAhOsNNlo7HVdKLZApmT2rbGAZBDvJn4bvuPdUWkgT8AwCKcMTg7UZBnzLOZAgbxhUZCxKjttkYH7IHTaJpI22JEH2g5aFS59nyaFZAf923flrrZBNYScZD`
- Page ID: `178545214283555`
- Google API Key: `AIzaSyCjfzpZSc5etPlLDRJg6bc2N1CAZmXDX_k`

**Bài test thành công:**
- Video reel: externalPostId `840528568775707` ✅

### 2.2 Facebook Personal Profile ❌ CHƯA HOẠT ĐỘNG

**Mục tiêu**: Đăng text, ảnh, album, video, reel lên trang cá nhân bằng cookie (không có API token).

**Cookie hiện có** (c_user=61590613822118, account "Truc"):
```
datr=f1gVaqVQhkQGe0oem9i8xfxE; sb=f1gVajfXu5iK6GvQeOgA0EAn; wd=1875x947; c_user=61590613822118; ps_l=1; ps_n=1; fr=18LxzcKT0V2SmZlXk.AWd21TXlm0P8FvgOYUjGmLcHfxPJEToA9ibDh_BrCzWxlUK4y_E.BqItOr..AAA.0.0.BqItOr.AWdOjeuqVY8FhPGTDcOnBDuxqss; xs=33%3AOOwXCZ05jKU7IA%3A2%3A1779783895%3A-1%3A-1%3A%3AAcxbtro0JhfXkKIkK-BNLZAZ-5S_KZ-ZjaLolS-vNB8; presence=C%7B%22t3%22%3A%5B%5D%2C%22utc3%22%3A1780667308413%2C%22v%22%3A1%7D
```

**fb_dtsg** (từ business.facebook.com): `NAfzUgXgNRr6Q7loyhlFsgQrJSB11enO-lM1PuXDl2ofZ6r9dqfj6ZA:33:1779783895`
**lsd**: `sJ94sfdouDSoHMmfLkWzDw`
**jazoest**: `25566`

#### Các phương pháp ĐÃ THỬ VÀ THẤT BẠI:

**❌ Phương pháp 1: business.facebook.com token extraction**
- GET `https://business.facebook.com/business_locations/` với cookie
- Cookie cũ (c_user=100013526628431): HTTP 400 "Sorry something went wrong" — tài khoản không có Business Manager
- Cookie mới (c_user=61590613822118): Trả về trang nhưng KHÔNG chứa EAAG token (grep EAAG không có kết quả)
- Cũng thử: `business.facebook.com/`, `www.facebook.com/adsmanager/manage/campaigns` → không có EAAG

**❌ Phương pháp 2: mbasic.facebook.com composer**
- GET `https://mbasic.facebook.com/` → trả về HTML nhưng hiển thị "Trình duyệt này không hỗ trợ Facebook" (interstitial overlay)
- fb_dtsg VẪN có thể trích xuất từ footer forms
- POST đến `mbasic.facebook.com/composer/mbasic/` với fb_dtsg + xc_message → trả về trang "Lỗi" với ref_page=XComposerMBasicController nhưng BÀI KHÔNG ĐƯỢC ĐĂNG
- User-Agent đã dùng: `Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36`
- Nguyên nhân: Facebook server-side kiểm tra browser capabilities và chặn posting từ "unsupported browser"

**❌ Phương pháp 3: OAuth dialog token extraction**
- GET `https://www.facebook.com/dialog/oauth?client_id=6628568379&redirect_uri=fbconnect://success&response_type=token` với cookie
- Trả về HTML đầy đủ (OAuth dialog page) nhưng KHÔNG có access_token (cần user interaction click "Continue")
- Tuy nhiên: page source chứa reference đến `ComposerStoryCreateMutation` trong JavaScript bundle → xác nhận mutation tồn tại

**❌ Phương pháp 4: Facebook OAuth status endpoint**
- GET `https://www.facebook.com/x/oauth/status?client_id=256002347743983&...` với cookie
- Không có output

#### Phát hiện QUAN TRỌNG từ các test:

**✅ GraphQL API HOẠT ĐỘNG với cookie + fb_dtsg:**
```bash
POST https://www.facebook.com/api/graphql/
Cookie: <cookie>
Content-Type: application/x-www-form-urlencoded

fb_dtsg=<fb_dtsg>&__user=61590613822118&__a=1&fb_api_caller_class=RelayModern&doc_id=<doc_id>&variables=<json>
```
Response (với doc_id sai): `for (;;);{"__ar":1,"error":1357054,"errorSummary":"Không thể xử lý yêu cầu"...}`

**Ý nghĩa**: API phản hồi đúng format Facebook JSON (có prefix `for (;;);`), lỗi 1357054 = doc_id invalid. Cookie + fb_dtsg được chấp nhận. **Chỉ cần tìm đúng doc_id cho ComposerStoryCreateMutation.**

#### ĐỊNH HƯỚNG TIẾP THEO cho Facebook Profile:

**Hướng 1 (ưu tiên): Tìm đúng doc_id cho GraphQL ComposerStoryCreateMutation**
- doc_id thay đổi theo từng deployment Facebook (vài tuần/tháng)
- Cần trích xuất từ JavaScript bundle trên www.facebook.com
- Cách trích: load www.facebook.com → tìm trong JS files pattern `"ComposerStoryCreateMutation"` kèm `"__id":"<số>"` hoặc `"id":"<số>"`
- Variables mẫu cho text post:
```json
{
  "input": {
    "composer_entry_point": "inline_composer",
    "composer_source_surface": "timeline",
    "source": "WWW",
    "message": {"text": "Hello", "ranges": []},
    "audience": {"privacy": {"allow": [], "base_state": "EVERYONE", "deny": [], "tag_expansion_state": "UNSPECIFIED"}},
    "actor_id": "61590613822118",
    "idempotence_token": "<uuid>_FEED"
  },
  "displayCommentsFeedbackContext": null,
  "feedLocation": "TIMELINE",
  "feedbackSource": 0,
  "scale": 1,
  "privacySelectorRenderLocation": "COMET_STREAM",
  "renderLocation": "timeline",
  "useDefaultActor": false,
  "isFeed": false,
  "isTimeline": true
}
```

**Hướng 2: Trích EAAG token bằng phương pháp khác**
- Thử: `https://www.facebook.com/` → grep `"accessToken":"EAAG..."` (thêm --compressed)
- Thử: `b-api.facebook.com/method/auth.getSessionForApp` với Facebook Android app token
- Nếu có EAAG → dùng Graph API giống hệt Facebook Page

**Hướng 3: Bypass mbasic "unsupported browser"**
- Thử User-Agent của Facebook app: `[FBAN/FB4A;FBAV/430.0.0.0;...]`
- Thử User-Agent rất cũ: `Mozilla/5.0 (Linux; U; Android 4.4.2; ...)`
- Thử User-Agent Facebook Lite: `[FBAN/FBLite;...]`

**Hướng 4: Puppeteer trên server**
- Dùng headless browser để mở facebook.com, nhập text vào composer, click Post
- Phức tạp hơn nhưng đáng tin cậy nhất
- Server đã có Node.js, có thể cài puppeteer

**Lưu ý quan trọng về cookie:**
- Cookie bị ràng buộc một phần theo IP. Server IP (163.44.192.130) khác IP browser của user → có thể bị Facebook flag
- fb_dtsg thay đổi theo session, cần lấy mới mỗi lần (hoặc truyền từ payload)
- Nên kiểm tra cookie còn hạn bằng: GET mbasic.facebook.com → tìm "Đăng xuất" = còn hạn

### 2.3 TikTok ❌ CHƯA HOẠT ĐỘNG

**Mục tiêu**: Đăng album ảnh và video lên TikTok bằng cookie.

**Cookie TikTok đã có** (user cung cấp nhưng chưa test):
```
(cookie TikTok được cung cấp trong conversation ban đầu, cần user cung cấp lại vì đã hết context)
```

**Thách thức chính:**
- TikTok có anti-bot mạnh: X-Bogus và msToken headers được generate bởi client-side JavaScript
- Server-side request sẽ thiếu các headers này → bị chặn
- TikTok Content Posting API (chính thức) yêu cầu OAuth app được duyệt

**Workflow V60 hiện tại:**
- Node `TikTok Build Request`: Hỗ trợ 2 mode:
  - API mode (có OAuth token): POST đến `https://open.tiktokapis.com/v2/post/publish/video/init/`
  - Cookie mode: Extract sessionid + tt_csrf_token từ cookie → POST đến `https://www.tiktok.com/api/v1/item/create/`
- Chưa test vì cần giải quyết X-Bogus

**Định hướng:**
1. Thử cookie mode trước, xem có bị chặn không
2. Nếu bị chặn, cần tích hợp thư viện generate X-Bogus (ví dụ: `tiktok-signature`)
3. Hoặc dùng Puppeteer/Playwright trên server

### 2.4 YouTube ❌ CHƯA HOẠT ĐỘNG

**Mục tiêu**: Đăng Video và Short lên YouTube với tiêu đề, mô tả đầy đủ.

**Thông tin đã có:**
- Client Secret: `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`
- CẦN: Client ID, Refresh Token (chưa có)

**Workflow V60 hiện tại:**
- Node `YouTube Prepare`: Hỗ trợ refresh token → lấy access_token mới
- Node `YouTube Upload Init`: POST đến `https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status`
- Upload flow: Init (lấy resumable URL) → Upload binary → Done

**Định hướng:**
1. Tạo OAuth 2.0 credentials trong Google Cloud Console (Client ID + Secret)
2. Chạy flow authorization: user mở browser → authorize → lấy authorization code → exchange lấy refresh_token
3. Lưu refresh_token vào channel settings (Google Sheet)
4. Workflow tự refresh access_token trước mỗi upload

### 2.5 Instagram, LinkedIn (trong V60 nhưng chưa triển khai)
- Instagram: Node `IG Create Container` → `IG Publish Container` (Graph API)
- LinkedIn: Node `LinkedIn Post` → UGC Posts API
- Chưa có token/credentials

---

## 3. WORKFLOW n8n V60 - CẤU TRÚC CHI TIẾT

### Luồng chính (connections):
```
Webhook Trigger
  → Normalize Payload (Code node - xử lý payload, detect platform, build endpoints)
    → Payload Valid?
      ├── True → Is Facebook Page?
      │           ├── True → Is Drive Folder?
      │           │           ├── True → List Drive Folder → Parse Drive Files → Upload Unpublished Photo → Merge Photo IDs → Publish Album Post → Build Response
      │           │           └── False → FB Page Publish → Build Response
      │           └── False → Is Facebook Profile?
      │                       ├── True → FB Profile mbasic Get → FB Profile mbasic Extract → FB mbasic Valid?
      │                       │           ├── True → FB Profile mbasic Post → Build Response
      │                       │           └── False → Respond Cookie Expired
      │                       └── False → Is TikTok?
      │                                   ├── True → TikTok Build Request → TikTok Publish → Build Response
      │                                   └── False → Is YouTube?
      │                                               ├── True → YouTube Prepare → YouTube Upload Init → Build Response
      │                                               └── False → Is Instagram?
      │                                                           ├── True → IG Create Container → IG Publish Container → Build Response
      │                                                           └── False → Is LinkedIn?
      │                                                                       ├── True → LinkedIn Post → Build Response
      │                                                                       └── False → Respond Unsupported
      └── False → Respond Error

Build Response → Respond Result
```

### Node "Normalize Payload" - Logic chính:
- Detect platform từ `platform` field + `channel_name`
- Convert Drive URL → direct download URL (`lh3.googleusercontent.com/d/`)
- Detect Drive folder → set `is_drive_folder=true`, build Drive API list URL
- Detect media type: album/reel/video/image/text
- Build Facebook Graph API endpoints cho FB Page
- Extract `c_user` từ cookie cho FB Profile
- Extract `sessionid` + `tt_csrf_token` cho TikTok
- Build YouTube metadata (snippet, status)
- Build Instagram container endpoints
- Build LinkedIn UGC body

### Các node CŨ vẫn tồn tại nhưng KHÔNG kết nối:
- `FB Profile Get API Token` (GET business.facebook.com/business_locations/)
- `FB Profile Build API` (extract EAAG, build Graph API)
- `FB Profile Has Token?` (check EAAG extracted)
- `FB Profile Is Album?` (route to album flow)
- `FB Profile Graph Publish` (POST Graph API with user token)

> Các node này vẫn nằm trên canvas n8n, có thể kết nối lại nếu tìm được cách trích EAAG token.

---

## 4. APP CODE - CẤU TRÚC LIÊN QUAN

### publish-automation.ts
- `getDuePublishItems()`: Đọc từ Google Sheet → tìm bài có status "scheduled" + đến giờ → trả về DuePublishItem[]
- `DuePublishItem` type chứa: post_id, platform, channel_id, token, cookie, message, media_url, media_type, format, google_api_key...
- Platform detection: `normalizePublishPlatform()` — nhận diện facebook_page, facebook_profile, tiktok, youtube, instagram, linkedin
- Cookie platforms (facebook_profile, tiktok): dùng cookie thay vì token
- `readCookie()`: Đọc cookie từ post data hoặc channel settings
- `readToken()`: Đọc token từ post data hoặc channel settings

### Google Sheet "Quản lý Page" (Channel Settings)
- Mỗi dòng = 1 kênh đăng bài
- Các cột: Name, Platform, ID/Page ID, Token, Cookie, Sheet Name...
- App đọc sheet này để map bài viết → kênh → credentials

### Google Sheet "Calendar page" (Content Calendar)  
- Mỗi dòng = 1 bài viết cần đăng
- Các cột: post_id, channel_name, platform, content/message, media_url, format, schedule_date, time_post, status
- Status "scheduled"/"đã lên lịch" = chờ đăng

---

## 5. QUY TẮC BẮT BUỘC

1. **KHÔNG thay đổi cấu hình kết nối đang hoạt động**: Các node Facebook Page, webhook, Drive folder đã hoạt động → giữ nguyên
2. **Workflow file V60 trên local** có thể khác với bản trên n8n server (user đã sửa trực tiếp trên UI). Khi cần sửa → hướng dẫn sửa trên n8n UI hoặc tạo file mới import
3. **Cookie cần refresh thường xuyên**: fb_dtsg, lsd thay đổi theo session. Nên thiết kế flow tự trích xuất fb_dtsg từ page HTML nếu có thể
4. **Server IP khác browser IP**: Cookie-based requests từ server (163.44.192.130) có thể bị Facebook flag. Cần monitor và có fallback

---

## 6. LỆNH TEST ĐÃ CHẠY VÀ KẾT QUẢ

### Test Facebook Page (TẤT CẢ THÀNH CÔNG ✅)
```bash
# Text
curl -s -X POST https://hoctoanchuong1.io.vn/webhook/app-publish -H "Content-Type: application/json" \
  -d '{"post_id":"TEST-001","platform":"facebook_page","channel_id":"178545214283555","token":"EAFio8FdZBCZC...","message":"Test text"}'

# Album từ Drive folder
curl -s -X POST https://hoctoanchuong1.io.vn/webhook/app-publish -H "Content-Type: application/json" \
  -d '{"post_id":"TEST-002","platform":"facebook_page","channel_id":"178545214283555","token":"EAFio8FdZBCZC...","message":"Test album","media_url":"https://drive.google.com/drive/folders/FOLDER_ID","format":"album","google_api_key":"AIzaSy..."}'

# Video / Reel
curl -s -X POST https://hoctoanchuong1.io.vn/webhook/app-publish -H "Content-Type: application/json" \
  -d '{"post_id":"TEST-003","platform":"facebook_page","channel_id":"178545214283555","token":"EAFio8FdZBCZC...","message":"Test video","media_url":"https://...mp4","format":"reel"}'
```

### Test Facebook Profile (TẤT CẢ THẤT BẠI ❌)
```bash
# mbasic approach - trả về "Trình duyệt không hỗ trợ"
curl -s -X POST https://hoctoanchuong1.io.vn/webhook/app-publish -H "Content-Type: application/json" \
  -d '{"post_id":"TEST-PROFILE","platform":"facebook_profile","message":"Test profile","cookie":"datr=f1gVaqVQhkQGe0oem9i8xfxE;..."}'

# GraphQL API direct - lỗi 1357054 (doc_id sai)
curl -s -X POST 'https://www.facebook.com/api/graphql/' \
  -H 'Cookie: datr=f1gVaqVQhkQGe0oem9i8xfxE;...' \
  -H 'Content-Type: application/x-www-form-urlencoded' \
  -d 'fb_dtsg=NAfzUgXg...&__user=61590613822118&__a=1&doc_id=9456207124398498&variables={}'
# Response: for (;;);{"error":1357054,"errorSummary":"Không thể xử lý yêu cầu"}
```

### Test trích xuất EAAG token (TẤT CẢ THẤT BẠI ❌)
```bash
# Tất cả đều không trả về EAAG:
curl -s 'https://business.facebook.com/business_locations/' -H 'Cookie: ...' | grep -oP 'EAAG...'  # Không có
curl -s 'https://business.facebook.com/' -H 'Cookie: ...' | grep -oP 'EAAG...'  # Không có
curl -s -L 'https://www.facebook.com/adsmanager/manage/campaigns' -H 'Cookie: ...' | grep -oP 'EAAG...'  # Không có
curl -s --compressed 'https://www.facebook.com/' -H 'Cookie: ...' | grep -oP '"accessToken":"[^"]+"'  # Không có
```

### Test kiểm tra bài đăng trên profile (THẤT BẠI ❌)
```bash
# Kiểm tra timeline xem bài test có xuất hiện không:
curl -s 'https://mbasic.facebook.com/profile.php?id=61590613822118&v=timeline' -H 'Cookie: ...' | grep -oP 'Test[^<]{0,100}'
# Kết quả: KHÔNG có bài nào → xác nhận mbasic POST không tạo bài
```

### Test GraphQL doc_id (2 doc_id đều SAI ❌)
```bash
# doc_id 9456207124398498 (ViewerProfileCardSectionQuery) → error 1357054
# doc_id 9171446456278303 (ComposerStoryCreateMutation guess) → error 1357054
# Cả 2 đều trả về: for (;;);{"error":1357054,"errorSummary":"Không thể xử lý yêu cầu"}
# → API HOẠT ĐỘNG nhưng doc_id sai. Cần tìm đúng doc_id.
```

---

## 7. TÓM TẮT ĐỊNH HƯỚNG ƯU TIÊN

### Ưu tiên 1: Facebook Profile posting
**Phương pháp khả thi nhất**: GraphQL API + đúng doc_id
- Cookie + fb_dtsg đã được xác nhận hoạt động với GraphQL API
- Cần tìm doc_id cho `ComposerStoryCreateMutation` (thay đổi theo deployment)
- Hoặc tìm cách trích xuất EAAG user access token từ cookie session

### Ưu tiên 2: YouTube OAuth setup
- Tạo OAuth credentials trong Google Cloud Console
- Chạy authorization flow lấy refresh_token
- Workflow V60 đã có node YouTube Prepare + Upload Init sẵn

### Ưu tiên 3: TikTok posting
- Test cookie-based approach trước
- Cần giải quyết X-Bogus header nếu bị chặn
- Hoặc dùng TikTok Content Posting API (cần đăng ký developer app)

---

## 8. THÔNG TIN TÀI KHOẢN & CREDENTIALS

### Facebook
- **Page ID**: 178545214283555
- **Page Token**: EAFio8FdZBCZCMBRhI31zBSdaAJYP2ZAs6G6ZC8JKiu74CPwWxE8ZAy4kPLI7cXJ8MqNVgIZCdqhNBX2LKuqAsuBSWZBLXfwvDC1BBzloj4Ng5ZAhOsNNlo7HVdKLZApmT2rbGAZBDvJn4bvuPdUWkgT8AwCKcMTg7UZBnzLOZAgbxhUZCxKjttkYH7IHTaJpI22JEH2g5aFS59nyaFZAf923flrrZBNYScZD
- **Personal c_user (cũ, không có BM)**: 100013526628431
- **Personal c_user (mới, có BM)**: 61590613822118
- **Cookie cá nhân**: (xem mục 2.2 ở trên)
- **fb_dtsg**: NAfzUgXgNRr6Q7loyhlFsgQrJSB11enO-lM1PuXDl2ofZ6r9dqfj6ZA:33:1779783895
- **lsd**: sJ94sfdouDSoHMmfLkWzDw
- **jazoest**: 25566

### Google
- **API Key**: AIzaSyCjfzpZSc5etPlLDRJg6bc2N1CAZmXDX_k
- **Content Sheet ID**: 12X7PWEpE6ktR7K51xxd3a8AV6qv26sVAgEebJmKx4sw

### YouTube
- **Client Secret**: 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
- **Client ID**: CHƯA CÓ (cần tạo trong Google Cloud Console)
- **Refresh Token**: CHƯA CÓ (cần chạy OAuth flow)

### n8n
- **Webhook URL**: https://hoctoanchuong1.io.vn/webhook/app-publish
- **Secret**: dev-n8n-secret-123456

---

## 9. CÁCH TIẾP TỤC CÔNG VIỆC

### Nếu muốn tiếp tục Facebook Profile:
1. Đọc file `workflows/n8n/ai-content-auto-publish-v60.json` để hiểu cấu trúc workflow
2. Focus vào tìm doc_id cho ComposerStoryCreateMutation (GraphQL approach)
3. Hoặc tìm phương pháp trích EAAG token từ cookie
4. Test trực tiếp trên server bằng curl trước khi sửa workflow
5. Khi có phương pháp hoạt động → sửa node trong n8n UI (hướng dẫn user từng bước)

### Nếu muốn setup YouTube:
1. Hướng dẫn user tạo OAuth 2.0 Client ID trong Google Cloud Console
2. Enable YouTube Data API v3
3. Chạy authorization flow lấy refresh_token
4. Test với curl: POST `googleapis.com/upload/youtube/v3/videos`
5. Cập nhật channel settings với refresh_token

### Nếu muốn setup TikTok:
1. Yêu cầu user cung cấp lại cookie TikTok (đã mất context)
2. Test cookie-based POST đến TikTok API
3. Nếu bị X-Bogus → cần research giải pháp generate header

### Quy trình sửa workflow n8n:
1. LUÔN hướng dẫn sửa trên n8n UI (không SCP file vì SSH key chưa cấu hình)
2. Mô tả rõ: node nào → mở ra → thay code gì → save
3. Test bằng curl POST webhook trước khi xác nhận xong
4. Nếu tạo workflow mới → tạo file JSON → user download → import qua n8n UI

---

*Tài liệu cập nhật: 2026-06-05*
*Phiên bản workflow: V60*
*Trạng thái: Facebook Page ✅ | Facebook Profile ❌ | TikTok ❌ | YouTube ❌*

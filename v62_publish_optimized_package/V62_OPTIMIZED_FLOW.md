# V62 – Bản tối ưu luồng đăng bài: App → Google Sheet → n8n → Google Sheet → App

## Mục tiêu

Dừng hoàn toàn việc server Next.js tự đăng bài trực tiếp lên Facebook/TikTok/YouTube.  
Server chỉ đóng vai trò điều phối:

1. App nhận thao tác "Đăng ngay".
2. App ghi trạng thái vào Google Sheet Calendar: `publishing`.
3. App gọi n8n webhook và truyền `post_id`.
4. n8n đọc dữ liệu từ Google Sheet:
   - Calendar page: nội dung, lịch đăng, trạng thái.
   - Quan ly Page / Channels: token, cookie, cURL data, page_id, platform.
5. n8n xử lý đăng bài theo platform.
6. n8n cập nhật Google Sheet:
   - `status=posted` hoặc `status=error`
   - `status_fb/status_tiktok/status_ytb`
   - `result_link/link_post_fb/link_post_tiktok/link_post_ytb`
   - `external_post_id`
   - `publish_error`
   - `updated_at`
7. App reload/sync lại từ Google Sheet để hiển thị kết quả.

---

## Lý do cần đổi luồng

Các lỗi hiện tại đến từ việc có nhiều nơi cùng xử lý đăng bài:

- Next.js `/api/publish` vừa validate, vừa lookup channel, vừa đăng Facebook Page trực tiếp, vừa gọi n8n.
- Popup gọi `/api/publish`, sau đó gọi tiếp `/api/content-calendar/update-status`.
- Có lúc cập nhật sheet con, có lúc cập nhật Calendar page.
- Một số request bị lặp vì UI và server cùng xử lý trạng thái.
- `curl` nội bộ bị 401 do route yêu cầu session/cookie, nhưng n8n cần gọi bằng secret header.

Luồng V62 chỉ còn một nguồn xử lý thật: **n8n**.

---

## Luồng chuẩn V62

```text
[User click Đăng ngay]
        |
        v
App /api/publish/request
        |
        | 1. check post_id
        | 2. update Calendar row: status=publishing
        | 3. call n8n webhook
        v
n8n /webhook/app-publish-v62
        |
        | 1. read Calendar by post_id
        | 2. read Channel Settings by page/channel/platform
        | 3. normalize payload
        | 4. route by platform
        v
Platform Publisher
        |
        | facebook_page      -> Graph API Page token
        | facebook_profile   -> GraphQL/cURL data from channel sheet
        | tiktok             -> TikTok token/cookie/cURL data
        | youtube            -> OAuth token/refresh_token + media URL
        v
n8n update Calendar row
        |
        | status=posted/error
        | result_link/external_post_id/error
        v
App sync/reload from Google Sheet
```

---

## Sheet chuẩn cần có

### 1. Calendar page

Bắt buộc:

| Cột | Mục đích |
|---|---|
| post_id | ID bài đăng duy nhất |
| page | Tên kênh/page |
| nền tảng | facebook_page / facebook_profile / tiktok / youtube |
| lịch_đăng | Ngày đăng |
| time_post | Giờ đăng |
| status | draft / scheduled / publishing / posted / error |
| định_dạng | Text / Ảnh / Video / Reel/Short/Tiktok / Carousel |
| message_log | Nội dung Facebook |
| message_log_TikTok | Nội dung TikTok |
| title_log_ytb | Tiêu đề YouTube |
| message_log_ytb | Mô tả YouTube |
| result_link | Link media / Drive / nguồn dùng chung |
| link_post_fb | Link bài Facebook sau khi đăng |
| link_post_tiktok | Link bài TikTok sau khi đăng |
| link_post_ytb | Link video YouTube sau khi đăng |
| external_post_id | ID bài đăng trả về |
| publish_error | Lỗi nếu đăng thất bại |
| updated_at | Thời gian cập nhật |

### 2. Quan ly Page / Channels

Bắt buộc:

| Cột | Mục đích |
|---|---|
| channel_id | ID nội bộ hoặc page_id |
| page | Tên kênh |
| platform | facebook_page / facebook_profile / tiktok / youtube |
| status | active/inactive |
| token | Fanpage token / TikTok token / YouTube access token |
| page_id | Facebook Page ID |
| cookie | Cookie cho facebook_profile/tiktok nếu dùng cURL |
| curl_json | DevTools cURL JSON/export |
| fb_dtsg | Facebook profile token nếu dùng GraphQL |
| lsd | Facebook profile LSD |
| jazoest | Facebook profile jazoest |
| fb_doc_id | ComposerStoryCreateMutation doc_id |
| fb_variables | Variables template nếu có |
| yt_client_id | YouTube OAuth client id |
| yt_client_secret | YouTube OAuth client secret |
| yt_refresh_token | YouTube refresh token |
| updated_at | Cập nhật gần nhất |

---

## Quy tắc route theo platform

### Facebook Page

Điều kiện:

```text
platform = facebook_page
page_id có dữ liệu
token có dữ liệu
```

n8n gọi:

```text
Text:  POST /{page_id}/feed
Image: POST /{page_id}/photos
Video: POST /{page_id}/videos
Album: upload unpublished photos -> /feed attached_media
```

### Facebook Profile

Điều kiện:

```text
platform = facebook_profile
cookie có dữ liệu
c_user hoặc fb_user_id có dữ liệu
fb_dtsg/lsd/jazoest/doc_id có dữ liệu nếu dùng GraphQL
```

Ưu tiên:

1. Nếu có DevTools GraphQL payload/cURL JSON → replay GraphQL đã normalize.
2. Nếu có EAAG user token trích được → Graph API user.
3. Nếu không đủ dữ liệu → `status=error`, không retry lặp.

### TikTok

Điều kiện:

```text
platform = tiktok
media_url/result_link có video URL
token hoặc cookie/curl_json có dữ liệu
```

Ưu tiên:

1. Official TikTok API nếu có token.
2. cURL/cookie flow nếu có cURL JSON hợp lệ.
3. Nếu thiếu video URL hoặc auth → `status=error`.

### YouTube

Điều kiện:

```text
platform = youtube
media_url/result_link có video URL
yt_refresh_token hoặc token có dữ liệu
```

Luồng chuẩn:

1. Refresh access token nếu có refresh_token.
2. Init resumable upload.
3. Upload binary từ media URL.
4. Trả `publishedUrl=https://youtube.com/watch?v=...`.

---

## Chuẩn response n8n trả về app

Tất cả platform phải trả đúng format này:

```json
{
  "ok": true,
  "post_id": "TDT-0603-1511-OD",
  "platform": "facebook_page",
  "status": "posted",
  "externalPostId": "123456789",
  "publishedUrl": "https://facebook.com/...",
  "error": "",
  "statusCode": 200
}
```

Nếu lỗi:

```json
{
  "ok": false,
  "post_id": "TDT-0603-1511-OD",
  "platform": "facebook_profile",
  "status": "error",
  "externalPostId": "",
  "publishedUrl": "",
  "error": "Missing cookie/fb_dtsg/doc_id",
  "statusCode": 400
}
```

---

## Thay đổi bắt buộc trong App

### 1. Không đăng trực tiếp trong `/api/publish`

Route `/api/publish` không được gọi Facebook API nữa.  
Chỉ nhận request, ghi `publishing` vào Calendar, gọi n8n webhook, nhận response.

### 2. Popup không tự update sheet sau publish

Không gọi riêng:

```text
/api/content-calendar/update-status
```

Sau khi n8n xong, Google Sheet đã được cập nhật. App chỉ `onSaved()` hoặc reload dữ liệu.

### 3. Chặn đăng lặp

Nếu `status=publishing` hoặc `status=posted`, không cho bấm đăng tiếp.

### 4. Đồng bộ app từ Calendar

App phải lấy trạng thái từ Calendar page, không lấy sheet con theo page.

---

## ENV cần có

```env
N8N_PUBLISH_WEBHOOK_URL="https://hoctoanchuong1.io.vn/webhook/app-publish-v62"
N8N_WEBHOOK_SECRET="dev-n8n-secret-123456"

CONTENT_SHEET_ID="12X7PWEpE6ktR7K51xxd3a8AV6qv26sVAgEebJmKx4sw"
CONTENT_CALENDAR_SHEET_NAME="Calendar page"
CHANNEL_SETTINGS_SHEET_NAME="Quan ly Page"

GOOGLE_SERVICE_ACCOUNT_EMAIL="..."
GOOGLE_PRIVATE_KEY="..."
```

---

## Kết luận

V62 cần chuyển toàn bộ publishing engine sang n8n.  
Next.js chỉ làm nhiệm vụ:

- validate user request
- khóa bài đang đăng
- ghi trạng thái vào Calendar
- gọi n8n
- hiển thị kết quả sau khi Google Sheet cập nhật

Như vậy sẽ xử lý dứt điểm các lỗi:

- Payload không hợp lệ giữa app và route publish
- Đăng lặp
- Cập nhật nhầm sheet con
- Server đăng trực tiếp khác logic n8n
- Calendar không đồng bộ về app

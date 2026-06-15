# AI Content Command Center - Starter Kit

Starter kit này là bộ khung để phát triển phần mềm AI content theo mô tả:

- Đăng ký/đăng nhập bằng Google, Facebook hoặc email + mật khẩu riêng.
- Dashboard người dùng: nội dung đã tạo, đã lên lịch, draft, kênh đăng, thời gian sử dụng.
- Quản lý tài khoản người dùng: tên, số điện thoại, email, avatar, lịch sử làm việc.
- Tạo content bằng AI qua OpenAI/Claude API.
- AI Memory/RAG để tìm yêu cầu cũ/tương tự, tránh tạo nội dung trùng lặp và tiết kiệm token.
- Kết nối Google Sheet làm bảng trạng thái bài đăng.
- Đăng bài qua n8n chạy ẩn: Facebook Fanpage, TikTok, LinkedIn, YouTube.
- CRM/Admin dành cho chủ phần mềm: quản lý user, usage log, pipeline khách hàng.
- Có thể chạy web trên mọi máy; sau đó đóng gói Windows/Mac bằng Tauri.

> Lưu ý quan trọng: Facebook Fanpage có thể tự động publish qua Meta Pages API. Facebook trang cá nhân không nên cam kết auto-post do hạn chế API; nên làm dạng nhắc đăng/thủ công/share dialog.

---

## 1. Cấu trúc thư mục

```txt
ai-content-command-center/
  src/
    app/
      api/                  # API Route Handlers
      dashboard/            # Dashboard người dùng
      admin/                # CRM/Admin chủ phần mềm
      content/              # Quản lý nội dung
      calendar/             # Lịch đăng
      channels/             # Kết nối kênh
      ai-chat/              # Chat AI Agent
      account/              # Quản lý tài khoản
    components/             # UI components
    lib/                    # Prisma, auth, AI, n8n, sheet, logs
  prisma/
    schema.prisma           # Database schema
    migrations/0001_init_pgvector.sql
  n8n/workflows/            # Workflow mẫu để import vào n8n
  docker-compose.yml        # PostgreSQL + Redis + n8n
  .env.example              # Biến môi trường cần cấu hình
```

---

## 2. Công cụ cần cài

### Bắt buộc

```bash
node -v      # nên dùng Node 20+
npm -v
docker -v
git --version
```

### Windows

Cài:

- Node.js LTS
- Git Bash
- Docker Desktop
- VS Code

### Mac

Cài:

```bash
brew install node git
```

Sau đó cài Docker Desktop cho Mac.

---

## 3. Chạy local bằng Docker + Next.js

### Bước 1: copy file env

```bash
cp .env.example .env
```

Sửa `.env` theo thông tin thật.

### Bước 2: bật database, redis, n8n

```bash
docker compose up -d
```

Dịch vụ local:

```txt
PostgreSQL: localhost:5432
Redis:      localhost:6379
n8n:        http://localhost:5678
App:        http://localhost:3000
```

### Bước 3: cài package

```bash
npm install
```

### Bước 4: tạo Prisma client và migrate database

```bash
npx prisma generate
npx prisma migrate dev --name init
```

Sau khi migrate Prisma xong, bật pgvector và function search:

```bash
psql "$DATABASE_URL" -f prisma/migrations/0001_init_pgvector.sql
```

Nếu chưa có `psql`, có thể chạy trong container Postgres:

```bash
docker exec -i ai_content_postgres psql -U postgres -d ai_content < prisma/migrations/0001_init_pgvector.sql
```

### Bước 5: chạy app

```bash
npm run dev
```

Mở:

```txt
http://localhost:3000
```

---

## 4. Cấu hình OAuth login

### Google login

Tạo OAuth app tại Google Cloud Console:

```txt
Authorized redirect URI:
http://localhost:3000/api/auth/callback/google
```

Điền vào `.env`:

```env
GOOGLE_CLIENT_ID="..."
GOOGLE_CLIENT_SECRET="..."
```

### Facebook login

Tạo app tại Meta for Developers:

```txt
Valid OAuth Redirect URI:
http://localhost:3000/api/auth/callback/facebook
```

Điền:

```env
FACEBOOK_CLIENT_ID="..."
FACEBOOK_CLIENT_SECRET="..."
```

### Đăng ký email/password

Gọi API:

```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Demo User","email":"demo@example.com","password":"12345678"}'
```

Sau đó đăng nhập bằng trang `/api/auth/signin` hoặc tạo màn login riêng.

---

## 5. Cấu hình AI

Điền vào `.env`:

```env
OPENAI_API_KEY="sk-..."
ANTHROPIC_API_KEY="sk-ant-..."
AI_PROVIDER="openai"
```

Cơ chế AI trong code:

1. User gửi yêu cầu tạo content.
2. Backend tìm nội dung cũ tương tự trong `memory_items`.
3. Backend gọi OpenAI hoặc Claude.
4. Lưu content vào `content_items`.
5. Lưu câu trả lời vào AI memory.
6. Trả kết quả cho dashboard.

---

## 6. Cấu hình Google Sheet

Google Sheet nên có cột:

```txt
post_id, workspace_id, brand_name, platform, channel_name, topic, content_type,
title, caption, media_brief, media_url, status, scheduled_time, published_time,
published_url, error_message, created_by, approved_by, created_at, updated_at
```

Nguyên tắc:

- Database là nguồn dữ liệu chính.
- Google Sheet chỉ là bảng trạng thái phụ.
- Không lưu token trong Sheet.
- Mọi dòng phải có `post_id`.
- Update theo `post_id`, không update mù theo số dòng.

Trong starter kit này, `src/lib/googleSheets.ts` là wrapper mẫu. Khi triển khai thật cần tạo Google Service Account hoặc OAuth app, sau đó cấp quyền sheet cho service account.

---

## 7. Cấu hình n8n

Mở:

```txt
http://localhost:5678
```

Tạo tài khoản owner n8n, sau đó import các workflow trong:

```txt
n8n/workflows/
```

Workflow mẫu:

```txt
wf03-ai-generate.json
wf06-publish-scheduled-post.json
wf12-update-publish-status.json
```

Trong `.env`, khai báo webhook n8n:

```env
N8N_BASE_URL="http://localhost:5678"
N8N_PUBLISH_WEBHOOK_URL="http://localhost:5678/webhook/publish-post"
N8N_SHEET_SYNC_WEBHOOK_URL="http://localhost:5678/webhook/sheet-sync-out"
N8N_WEBHOOK_SECRET="change-me"
```

Khi lên production, không để n8n mở public không bảo vệ. Dùng HTTPS, basic auth, firewall hoặc reverse proxy.

---

## 8. API chính đã có trong starter kit

```txt
POST /api/auth/register
GET  /api/me
PATCH /api/me/profile

GET  /api/dashboard/overview
GET  /api/content
POST /api/content/generate
POST /api/content/[id]/schedule
POST /api/content/[id]/publish-now

POST /api/ai/chat
POST /api/ai/memory/search

GET  /api/admin/users
GET  /api/admin/crm/pipeline
POST /api/admin/crm/leads

POST /api/webhooks/n8n/publish-status
POST /api/webhooks/n8n/error
```

---

## 9. Cách test nhanh bằng curl

### Tạo content bằng AI

Cần đăng nhập trong trình duyệt để có session. Nếu test API trực tiếp thì cần thêm auth riêng hoặc tạm dùng mock user trong dev.

Payload mẫu:

```json
{
  "workspaceId": "workspace_id",
  "topic": "Đường huyết ổn định",
  "goal": "Tăng nhận diện",
  "audience": "Phụ nữ 35-55 tuổi",
  "channel": "facebook_page",
  "notes": "Giọng bác sĩ dễ hiểu, ưu tiên video ngắn"
}
```

### Webhook n8n cập nhật publish status

```bash
curl -X POST http://localhost:3000/api/webhooks/n8n/publish-status \
  -H "Content-Type: application/json" \
  -H "x-n8n-secret: change-me" \
  -d '{"postId":"POST_ID","status":"Posted","publishedUrl":"https://example.com/post/1"}'
```

---

## 10. Deploy thực tế

### Phương án đơn giản nhất

```txt
Frontend + Backend Next.js: Vercel
Database: Supabase hoặc Neon PostgreSQL
n8n: VPS riêng bằng Docker
Redis: Upstash hoặc VPS
Storage: Cloudflare R2 hoặc Supabase Storage
Domain/SSL: Cloudflare
```

### Production checklist

```txt
- Bật HTTPS cho app và n8n
- Mã hóa social access token
- Không lưu token trong Google Sheet
- Thêm rate limit API
- Thêm webhook secret giữa n8n và app
- Bật backup database hàng ngày
- Tách quyền user/admin
- Ghi log thao tác nhạy cảm
- Theo dõi lỗi bằng Sentry hoặc Logtail
```

---

## 11. Đóng gói Windows/Mac bằng Tauri

Sau khi web app chạy ổn:

```bash
npm create tauri-app@latest desktop
```

Chọn frontend React/Next.js hoặc cấu hình Tauri trỏ về web app. Cách nhanh nhất ở bản đầu:

```txt
Tauri chỉ đóng vai trò vỏ desktop.
App vẫn gọi backend production qua HTTPS.
```

Build:

```bash
npm run tauri build
```

Kết quả:

```txt
Windows: .exe/.msi
Mac: .dmg/.app
```

---

## 12. Những phần cần làm tiếp để lên bản thương mại

Starter kit này là khung kỹ thuật. Để thành sản phẩm bán được, cần bổ sung:

```txt
- Màn login/register đẹp riêng
- OAuth thật cho từng social platform
- Upload media thật
- Publisher adapter thật cho Facebook/TikTok/LinkedIn/YouTube
- Billing/subscription
- Team permission chi tiết hơn
- Queue worker riêng bằng BullMQ
- Realtime notification
- Test E2E
- App review của Meta/TikTok/LinkedIn/Google
```

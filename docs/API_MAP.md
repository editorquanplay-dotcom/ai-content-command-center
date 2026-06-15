# API Map

## User APIs

- `GET /api/me`: lấy thông tin user hiện tại.
- `PATCH /api/me/profile`: cập nhật tên, số điện thoại, avatar, công ty.

## Content APIs

- `GET /api/content`: danh sách nội dung.
- `POST /api/content/generate`: tạo content bằng AI + memory.
- `POST /api/content/[id]/schedule`: lên lịch nội dung.
- `POST /api/content/[id]/publish-now`: gọi n8n publish ngay.

## AI APIs

- `POST /api/ai/chat`: chat AI Agent.
- `POST /api/ai/memory/search`: semantic search trong memory.

## Admin/CRM APIs

- `GET /api/admin/users`: danh sách user.
- `GET /api/admin/crm/pipeline`: pipeline CRM.
- `POST /api/admin/crm/leads`: tạo lead mới.

## n8n Webhooks

- `POST /api/webhooks/n8n/publish-status`: n8n cập nhật trạng thái đăng bài.
- `POST /api/webhooks/n8n/error`: n8n báo lỗi.

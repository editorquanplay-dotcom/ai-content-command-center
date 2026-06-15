# Tổng hợp lỗi và bản sửa v4

## Lỗi 1: updated_at trong Google Sheet sai giờ/ngày
- Nguyên nhân: ghi ISO Date hoặc Date object khiến Google Sheet/browser hiển thị lệch múi giờ.
- Sửa: Apps Script dùng `Asia/Ho_Chi_Minh` và ghi `updated_at` dạng text `dd/MM/yyyy HH:mm:ss`.

## Lỗi 2: Dashboard mất mục Master Content
- Nguyên nhân: Dashboard v3 chỉ giữ KPI, chart và calendar, chưa mount panel Master Content.
- Sửa: thêm `MasterContentDashboardPanel` vào Dashboard.

## Lỗi 3: Calendar kéo thả lệch ngày
- Nguyên nhân: xử lý ngày bằng UTC/toISOString ở UI.
- Sửa: dùng local date key, calendar tuần/tháng theo local time.

## Lỗi 4: Dashboard và Calendar cần tách kiểu hiển thị
- Sửa:
  - Dashboard: calendar tuần
  - Lịch đăng: calendar tháng

## Lỗi 5: UX/UI cần chuẩn bị cho Mobile App
- Sửa:
  - Card-based layout
  - Header ngắn
  - KPI rõ
  - Icon UX/UI
  - Button không tràn chữ
  - Popup chỉnh sửa phù hợp desktop/mobile

## Lỗi 6: Đăng ký/đăng nhập và thông tin cá nhân cần validate
- Sửa:
  - `auth-validation.ts`
  - `profile-validation.ts`
  - Profile page mới
  - ProfileCompletionGuard bắt cập nhật sau 3 ngày

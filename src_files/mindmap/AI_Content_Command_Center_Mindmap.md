# Mindmap vận hành phần mềm AI Content Command Center

## 1. Mục tiêu hệ thống
- Tạo và quản lý nội dung đa kênh
- Đồng bộ dữ liệu giữa App và Google Sheet
- Tạo content bằng AI hoặc tự viết/paste
- Quản lý lịch đăng trực quan
- Chuẩn hóa Master Content làm dữ liệu nền cho AI
- Hỗ trợ mở rộng thành Mobile App

## 2. Cấu trúc module chính

### 2.1 Dashboard tổng quan
- KPI nội dung
  - Tổng nội dung
  - Đã lên lịch
  - Draft
  - Số kênh có nội dung
- Biểu đồ
  - Biểu đồ tròn theo trạng thái
  - Biểu đồ cột theo ngày
- Dashboard Master Content
  - Tổng dữ liệu nền
  - Dữ liệu đã duyệt
  - Số kênh
  - Nguồn dữ liệu
  - Review nhanh các kênh/pillar/angle/status
- Calendar tuần
  - Kéo thả đổi ngày
  - Bấm block để mở popup sửa
  - Cập nhật lại dữ liệu sau khi lưu

### 2.2 Master Content
- Nguồn dữ liệu nền cho AI
- Cách nhập dữ liệu
  - Nhập thủ công theo trường
  - Viết mô tả tự do
  - Upload file .txt/.docx/.pdf
  - Đọc từ Google Doc
  - Đọc từ Google Sheet Master
- Luồng AI phân tích
  - Người dùng nhập/upload
  - AI phân tích
  - Trích xuất JSON preview
  - Người dùng duyệt
  - Lưu vào Master Content
- Trường dữ liệu chính
  - Kênh
  - Mục tiêu
  - Pillar
  - Angle
  - Hook
  - CTA
  - Insight
  - Pain point
  - Solution
  - Status
  - Source

### 2.3 Content Studio
- Tab tự viết/paste content
  - Nhập nội dung
  - Chọn kênh đăng theo tên page thật
  - Chọn ngày
  - Chọn giờ HH:mm
  - Chọn định dạng
  - Thêm link media
  - Chọn status
  - Lưu
- Tab tạo content bằng AI
  - Chọn mode
    - Nội dung đơn
    - Kế hoạch 1 tuần
    - Kế hoạch 1 tháng
  - Nhập chủ đề
  - Nhập mục tiêu
  - Nhập nhóm người đọc
  - Chọn kênh chính
  - Chọn định dạng
  - AI tạo bản nháp
- Tab bản nháp
  - Review nội dung
  - Lưu từng bản nháp
  - Chuyển sang lịch đăng

### 2.4 Lịch đăng
- Hiển thị calendar theo tháng
- Mã màu theo kênh
- Mã màu theo trạng thái
- Kéo thả đổi ngày
- Bấm block để mở popup chỉnh sửa
- Sửa được
  - Kênh
  - Ngày đăng
  - Giờ đăng
  - Định dạng
  - Status
  - Link media
  - Nội dung
- Sau khi lưu
  - Cập nhật Calendar page
  - Cập nhật sheet con tương ứng

### 2.5 Kho nội dung
- Đọc dữ liệu từ Calendar page
- Lọc theo
  - Kênh
  - Trạng thái
  - Nền tảng
  - Từ khóa
- Xem nội dung đã tạo
- Mở chỉnh sửa lại nội dung

### 2.6 Kênh đăng
- Cấu hình kênh thật
  - Tên kênh
  - Nền tảng
  - ID
  - Token
  - Active
- Tiêu đề phân loại chỉ dùng để nhóm
  - Facebook cá nhân
  - Fanpage
  - TikTok/Reels
  - YouTube
- Khi thêm kênh
  - Tạo sheet con nếu chưa có
  - Đồng bộ danh sách kênh cho Content Studio

### 2.7 Tài khoản
- API key
  - OpenAI
  - Claude
  - Gemini
- Thông tin cá nhân
  - Họ tên
  - Email
  - Số điện thoại
  - Đơn vị
  - Vai trò
- Quy tắc bắt buộc
  - Sau 3 ngày sử dụng phải cập nhật thông tin cá nhân
  - Email phải đúng định dạng
  - Số điện thoại phải đúng định dạng Việt Nam

### 2.8 Đăng ký / Đăng nhập
- Đăng ký
  - Email đúng định dạng
  - Số điện thoại đúng định dạng nếu có
  - Mật khẩu tối thiểu 8 ký tự
  - Confirm password phải khớp
- Đăng nhập
  - Email đúng định dạng
  - Password không để trống
- Sau đăng nhập
  - Vào Dashboard
  - Nếu sau 3 ngày chưa có profile hợp lệ → bắt cập nhật profile

## 3. Luồng dữ liệu tổng thể

### 3.1 Tạo nội dung thủ công
1. Người dùng vào Content Studio
2. Chọn Tự viết/Paste
3. Nhập nội dung
4. Chọn kênh/page thật
5. Chọn ngày + giờ HH:mm
6. Chọn format + status
7. Bấm Lưu
8. App gọi API
9. API gọi Apps Script Web App
10. Apps Script ghi vào sheet con
11. Apps Script cập nhật Calendar page
12. Dashboard/Calendar đọc lại dữ liệu

### 3.2 Tạo nội dung bằng AI
1. Người dùng vào Content Studio
2. Chọn Tạo content bằng AI
3. Nhập chủ đề/mục tiêu/audience/kênh/format
4. AI đọc Master Content
5. AI tạo bản nháp
6. Người dùng review
7. Bấm Lưu
8. Nội dung được ghi vào hệ thống
9. Calendar và Dashboard cập nhật

### 3.3 Chỉnh lịch bằng kéo thả
1. Người dùng mở Dashboard hoặc Lịch đăng
2. Kéo content card sang ngày khác
3. App gọi API reschedule
4. Apps Script cập nhật lịch_đăng và updated_at
5. Calendar page và sheet con được cập nhật
6. UI báo cập nhật thành công

### 3.4 Chỉnh nội dung bằng popup
1. Người dùng bấm vào content card
2. Popup chỉnh sửa mở ra
3. Sửa nội dung/ngày/giờ/status
4. Bấm Lưu
5. App gọi API update
6. Apps Script upsert đúng post_id
7. UI reload dữ liệu mới

## 4. Chuẩn dữ liệu Google Sheet

### 4.1 Các cột chính
- post_id
- page
- id
- nền tảng
- lịch_đăng
- time_post
- status
- định_dạng
- updated_at
- status_fb
- status_tiktok
- status_ytb
- result_link
- message_log
- media_link
- hook
- cta
- hashtags
- source

### 4.2 Quy tắc thời gian
- lịch_đăng: dd/MM/yyyy hoặc yyyy-MM-dd
- time_post: HH:mm
- updated_at: dd/MM/yyyy HH:mm:ss theo Asia/Ho_Chi_Minh

### 4.3 Quy tắc post_id
- Tạo ngắn gọn theo kênh
- Dạng: PREFIX-MMDD-HHMM-RANDOM
- Ví dụ: BSHY-0603-0900-AB

## 5. UX/UI Mobile-ready

### 5.1 Desktop
- Sidebar trái
- Main content dạng card
- Dashboard nhiều biểu đồ
- Calendar có drag-drop

### 5.2 Tablet
- Sidebar thu gọn hoặc navigation rail
- Card 2 cột
- Popup full-width vừa màn hình

### 5.3 Mobile App
- Bottom navigation
  - Tổng quan
  - Tạo content
  - Lịch đăng
  - Kho nội dung
  - Tài khoản
- Dashboard rút gọn
- Calendar dạng agenda + month toggle
- Form nhập theo step
- Button cố định cuối màn hình

## 6. Checklist test tổng thể

### 6.1 Test môi trường
- Kiểm tra .env
- Kiểm tra CONTENT_WEBAPP_URL
- Kiểm tra CONTENT_WEBAPP_SECRET
- Restart app
- Clear .next

### 6.2 Test Apps Script
- Deploy Web App phiên bản mới
- Test upsert_content_post bằng PowerShell
- Test list_content_posts
- Test reschedule_content_post
- Kiểm tra updated_at đúng giờ Việt Nam

### 6.3 Test App
- /dashboard
- /master-content
- /content-studio
- /calendar
- /content-library
- /channels
- /account/profile

### 6.4 Test Auth/Profile
- Đăng ký email sai → báo lỗi
- Đăng ký phone sai → báo lỗi
- Login email sai → báo lỗi
- Profile thiếu thông tin → không cho lưu
- Sau 3 ngày chưa hoàn thiện profile → hiện yêu cầu cập nhật

## 7. Nguyên tắc an toàn
- Không hiển thị token thô cho người dùng cuối
- Không ghi đè Calendar page bằng luồng tạo mới
- Chỉ upsert theo post_id
- Sheet con là nguồn cập nhật nội dung chi tiết
- Calendar page là nguồn tổng hợp để dashboard/calendar đọc
- Luôn backup file trước khi overwrite
- Luôn chạy audit trước khi nghiệm thu

## 8. Cập nhật V5.0 - Master Content nâng cao

### 8.1 Review nhanh Master Content
- Hiển thị dạng danh sách cuộn
- Cho phép sửa/xóa trực tiếp
- Bấm sửa mở popup chỉnh sửa và lưu
- Nhóm dữ liệu theo page/kênh

### 8.2 Dòng cha - dòng con theo page
- Một page/kênh là dòng cha
- Nhiều chủ đề/nội dung của page là dòng con
- Tránh lặp page thành nhiều dòng chính

### 8.3 Chủ đề thay cho Hook
- Trường Hook trên UI đổi thành Chủ đề
- Dữ liệu vẫn tương thích cột HOOK cũ
- AI dùng Chủ đề để tự viết hook khi tạo content

### 8.4 Lịch theo thứ cho Master Content
- Chọn Thứ 2, Thứ 3, Thứ 4, Thứ 5, Thứ 6, Thứ 7, Chủ nhật
- Khi tạo kế hoạch tuần/tháng, AI lấy đúng chủ đề theo đúng thứ

### 8.5 Kho mô tả nội dung
- Bảng dữ liệu chuyển sang dạng cuộn khi vượt 50 hàng
- Header bảng cố định khi cuộn

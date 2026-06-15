# Workspace Layout Final Audit

Đã chuẩn hóa lại cấu trúc workspace để tránh lỗi lặp sidebar và lỗi duplicate route.

## Cấu trúc đúng

Các module người dùng nằm trong:

```txt
src/app/(workspace)
```

URL không đổi vì `(workspace)` là route group của Next.js.

## Module đã chuẩn hóa

```txt
/dashboard
/content-studio
/master-content
/workflow
/content-library
/calendar
/channels
/account
```

## Route tương thích cũ

```txt
/content -> redirect /content-library
/workflow-builder -> redirect /workflow
```

## Lỗi đã xử lý

- Không còn page trùng giữa `src/app/<module>` và `src/app/(workspace)/<module>`.
- Không còn render `AppShell` bên trong workspace page.
- Sidebar và nút AI chỉ render tại `src/app/(workspace)/layout.tsx`.
- `calendar` và `content-studio` đã bỏ wrapper cũ gây lặp sidebar.

## Kiểm tra nhanh

```powershell
Get-ChildItem "src\app" -Recurse -Filter "page.tsx" | Select-Object FullName
Get-ChildItem "src\app\(workspace)" -Recurse -Filter "page.tsx" | Select-String "AppShell|UserWorkspaceShell"
```

Kết quả đúng: không có `AppShell` hoặc `UserWorkspaceShell` trong page thuộc `(workspace)`.

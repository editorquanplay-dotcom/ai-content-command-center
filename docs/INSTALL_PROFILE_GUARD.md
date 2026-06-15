# Cài ProfileCompletionGuard

Để bắt buộc cập nhật thông tin cá nhân sau 3 ngày, thêm guard vào layout workspace.

Mở file:

```txt
src/app/(workspace)/layout.tsx
```

Thêm import:

```tsx
import ProfileCompletionGuard from "@/components/account/ProfileCompletionGuard";
```

Trong phần render, đặt component này bên trong layout, thường ngay trước hoặc sau `{children}`:

```tsx
<ProfileCompletionGuard />
{children}
```

Nếu layout đang có `AppShell` hoặc `UserWorkspaceShell`, đặt guard ở trong shell để overlay phủ toàn app.

Sau đó mở:

```txt
http://localhost:3000/account/profile
```

và test validate email/số điện thoại.

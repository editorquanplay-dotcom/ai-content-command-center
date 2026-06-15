# Tauri Desktop Wrapper

Cách triển khai khuyến nghị:

1. App chính vẫn là web SaaS.
2. Tauri chỉ là vỏ desktop cho Windows/Mac.
3. Desktop app mở giao diện web hoặc bundle frontend build.
4. Mọi dữ liệu vẫn lưu ở backend qua HTTPS.

## Create Tauri app

```bash
npm create tauri-app@latest desktop
cd desktop
npm install
npm run tauri dev
```

## Build

```bash
npm run tauri build
```

- Windows: `.exe` hoặc `.msi`
- Mac: `.dmg` hoặc `.app`

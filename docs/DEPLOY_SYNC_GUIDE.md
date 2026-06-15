# Huong dan dong bo code len server

## Thong tin server
- **Domain**: https://app.wherewindsmeetvn.store/
- **Server IP**: 163.44.192.130
- **Ket noi**: Termius (SSH)

---

## Cach 1: Dong bo bang Git (Khuyen nghi)

### Lan dau cai dat tren server
```bash
# SSH vao server
ssh root@163.44.192.130

# Clone repo (neu chua co)
cd /var/www
git clone <YOUR_REPO_URL> ai-content-command-center-final
cd ai-content-command-center-final

# Cai dependencies
npm install

# Tao file .env tren server
cp .env.example .env
nano .env
# => Sua cac bien moi truong cho server (DATABASE_URL, domain, etc.)

# Generate Prisma client
npx prisma generate

# Build app
npm run build

# Start bang PM2
pm2 start npm --name "ai-content-app" -- start
pm2 save
```

### Moi lan cap nhat code
```bash
# Tren may local: commit va push
git add -A
git commit -m "Mo ta thay doi"
git push origin main

# Tren server (SSH qua Termius):
ssh root@163.44.192.130
cd /var/www/ai-content-app/ai-content-command-center-final

# Pull code moi
git pull origin main

# Cai lai dependencies (neu co thay doi package.json)
npm install

# Generate Prisma (neu co thay doi schema)
npx prisma generate

# Build lai
npm run build

# Restart app
pm2 restart ai-content-app
```

---

## Cach 2: Dong bo bang SCP/SFTP (Khong can Git)

### Upload toan bo project
```bash
# Tu may local, chay:
scp -r E:\ai-content-command-center-final\* root@163.44.192.130:/var/www/ai-content-app/ai-content-command-center-final/
```

### Upload chi cac file da thay doi
```bash
# Upload file route.ts (API channel-settings)
scp E:\ai-content-command-center-final\src\app\api\channel-settings\route.ts \
  root@163.44.192.130:/var/www/ai-content-app/ai-content-command-center-final/src/app/api/channel-settings/route.ts

# Upload file channels page
scp "E:\ai-content-command-center-final\src\app\(workspace)\channels\page.tsx" \
  "root@163.44.192.130:/var/www/ai-content-app/ai-content-command-center-final/src/app/(workspace)/channels/page.tsx"

# Upload Apps Script guide
scp E:\ai-content-command-center-final\docs\CHANNEL_APPS_SCRIPT.gs \
  root@163.44.192.130:/var/www/ai-content-app/ai-content-command-center-final/docs/CHANNEL_APPS_SCRIPT.gs
```

### Sau khi upload, build lai tren server
```bash
ssh root@163.44.192.130
cd /var/www/ai-content-app/ai-content-command-center-final
npm run build
pm2 restart ai-content-app
```

---

## Cach 3: Dung Termius SFTP

1. Mo Termius
2. Ket noi den 163.44.192.130
3. Mo tab SFTP
4. Keo tha file tu may local sang server vao dung thu muc
5. SSH vao server, chay:
```bash
cd /var/www/ai-content-app/ai-content-command-center-final
npm run build
pm2 restart ai-content-app
```

---

## Cac file thuong thay doi

| File local | Duong dan tren server |
|---|---|
| `src/app/api/channel-settings/route.ts` | `/var/www/.../src/app/api/channel-settings/route.ts` |
| `src/app/(workspace)/channels/page.tsx` | `/var/www/.../src/app/(workspace)/channels/page.tsx` |
| `src/components/content-studio/ContentStudioClient.tsx` | `/var/www/.../src/components/content-studio/ContentStudioClient.tsx` |
| `src/app/api/content-studio/generate/route.ts` | `/var/www/.../src/app/api/content-studio/generate/route.ts` |
| `src/app/api/publish/route.ts` | `/var/www/.../src/app/api/publish/route.ts` |
| `.env` | `/var/www/.../.env` (CHI SUA TREN SERVER, KHONG UPLOAD TU LOCAL) |

---

## Quy trinh nhanh sau moi thay doi

```bash
# 1. Local: commit
git add -A && git commit -m "fix: mo ta" && git push

# 2. Server: pull + build + restart
ssh root@163.44.192.130 "cd /var/www/ai-content-app/ai-content-command-center-final && git pull && npm run build && pm2 restart ai-content-app"
```

Hoac gop thanh 1 lenh tu local:
```bash
git push && ssh root@163.44.192.130 "cd /var/www/ai-content-app/ai-content-command-center-final && git pull && npm run build && pm2 restart ai-content-app"
```

---

## Cai dat CHANNEL_MGMT_WEBAPP_URL (de xoa kenh dong bo Sheet)

### Buoc 1: Deploy Apps Script
1. Vao https://script.google.com
2. Tao project moi ten "Channel Management"
3. Copy noi dung file `docs/CHANNEL_APPS_SCRIPT.gs` dan vao Code.gs
4. Kiem tra SHEET_ID va SHEET_NAME dung voi Google Sheet cua ban
5. Deploy > New deployment > Web app
   - Execute as: **Me**
   - Who has access: **Anyone**
6. Copy URL deployment

### Buoc 2: Them vao .env tren server
```bash
ssh root@163.44.192.130
cd /var/www/ai-content-app/ai-content-command-center-final
nano .env

# Them dong:
CHANNEL_MGMT_WEBAPP_URL="https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec"

# Restart
pm2 restart ai-content-app
```

### Buoc 3: Test
```bash
# Test xoa kenh
curl -X DELETE https://app.wherewindsmeetvn.store/api/channel-settings \
  -H "Content-Type: application/json" \
  -d '{"channel_name": "Ten kenh can xoa"}'
```

---

## Kiem tra app sau deploy

```bash
# Kiem tra app dang chay
pm2 status

# Xem log
pm2 logs ai-content-app --lines 50

# Kiem tra HTTP response
curl -s https://app.wherewindsmeetvn.store/api/channel-settings | head -100

# Kiem tra health
curl -s -o /dev/null -w "%{http_code}" https://app.wherewindsmeetvn.store/
```

---

## Luu y quan trong
- **KHONG upload file .env tu local** len server (cau hinh khac nhau)
- **KHONG xoa thu muc node_modules** tren server truoc khi upload
- Luon **build lai** (`npm run build`) sau khi thay doi code
- Luon **restart PM2** sau khi build
- Neu loi, kiem tra log: `pm2 logs ai-content-app --lines 100`

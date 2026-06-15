# HUONG DAN DONG BO CODE LEN SERVER

## Thong tin server
- **Domain**: https://app.wherewindsmeetvn.store/
- **IP**: 163.44.192.130
- **Ket noi**: SSH qua Termius
- **User**: root (hoac user khac tuy cau hinh)
- **Thu muc app tren server**: /var/www/ai-content-app/ai-content-command-center-final
  (Neu khac thi thay doi cho phu hop trong toan bo huong dan)

---

## MUC LUC
1. [Cach 1: Dung SFTP trong Termius (De nhat - Khuyen nghi cho nguoi moi)](#cach-1-sftp-trong-termius)
2. [Cach 2: Dung SCP tu may local](#cach-2-scp-lenh)
3. [Cach 3: Dung Git (Chuyen nghiep nhat)](#cach-3-git)
4. [Sau khi upload: Build va restart](#sau-khi-upload-build-va-restart)
5. [Kiem tra app sau deploy](#kiem-tra-app-sau-deploy)
6. [Xu ly loi thuong gap](#xu-ly-loi-thuong-gap)
7. [Danh sach file thuong thay doi](#danh-sach-file-thuong-thay-doi)

---

## CACH 1: SFTP TRONG TERMIUS (De nhat)
<a name="cach-1-sftp-trong-termius"></a>

### Buoc 1: Mo Termius va ket noi SFTP

1. Mo app **Termius**
2. Bam vao server **163.44.192.130** (da luu san)
3. Bam vao tab **SFTP** (bieu tuong thu muc o thanh cong cu)
4. Ben trai la **may local**, ben phai la **server**

### Buoc 2: Di chuyen den thu muc dung

- **Ben phai (server)**: navigate den `/var/www/ai-content-app/ai-content-command-center-final/`
- **Ben trai (local)**: navigate den `E:\ai-content-command-center-final\`

### Buoc 3: Keo tha file

Keo file tu ben trai (local) sang ben phai (server) vao **dung thu muc tuong ung**.

**Vi du xoa kenh khong dong bo:**
- Keo file `src/app/api/channel-settings/route.ts` tu local sang server vao `src/app/api/channel-settings/`
- Keo file `src/app/(workspace)/channels/page.tsx` tu local sang server vao `src/app/(workspace)/channels/`

**Vi du cap nhat AI content:**
- Keo `src/components/content-studio/ContentStudioClient.tsx`
- Keo `src/app/api/content-studio/generate/route.ts`

> **LUU Y**: Khi Termius hoi "Overwrite?" → bam **Yes/Replace**

### Buoc 4: Chuyen sang tab SSH va build lai

Bam tab **Terminal/SSH** trong Termius, chay:

```bash
cd /var/www/ai-content-app/ai-content-command-center-final
npm run build
pm2 restart ai-content-app
```

### Buoc 5: Kiem tra

```bash
pm2 status
curl -s -o /dev/null -w "%{http_code}" https://app.wherewindsmeetvn.store/
```

Ket qua mong doi: `200`

---

## CACH 2: SCP (Lenh dong)
<a name="cach-2-scp-lenh"></a>

Chay tren **PowerShell cua may local (Windows)**:

### Upload 1 file cu the

```powershell
# Upload file route.ts (API channel-settings)
scp E:\ai-content-command-center-final\src\app\api\channel-settings\route.ts root@163.44.192.130:/var/www/ai-content-app/ai-content-command-center-final/src/app/api/channel-settings/route.ts

# Upload file channels page (luu y dau ngoac)
scp "E:\ai-content-command-center-final\src\app\(workspace)\channels\page.tsx" "root@163.44.192.130:/var/www/ai-content-app/ai-content-command-center-final/src/app/(workspace)/channels/page.tsx"

# Upload file ContentStudioClient
scp E:\ai-content-command-center-final\src\components\content-studio\ContentStudioClient.tsx root@163.44.192.130:/var/www/ai-content-app/ai-content-command-center-final/src/components/content-studio/ContentStudioClient.tsx

# Upload file generate route
scp E:\ai-content-command-center-final\src\app\api\content-studio\generate\route.ts root@163.44.192.130:/var/www/ai-content-app/ai-content-command-center-final/src/app/api/content-studio/generate/route.ts
```

### Upload nhieu file cung luc

```powershell
# Upload toan bo thu muc src (ghi de tat ca)
scp -r E:\ai-content-command-center-final\src root@163.44.192.130:/var/www/ai-content-app/ai-content-command-center-final/

# Upload toan bo thu muc docs
scp -r E:\ai-content-command-center-final\docs root@163.44.192.130:/var/www/ai-content-app/ai-content-command-center-final/
```

### Sau khi upload xong, SSH vao build lai

```powershell
ssh root@163.44.192.130 "cd /var/www/ai-content-app/ai-content-command-center-final && npm run build && pm2 restart ai-content-app"
```

### Lenh tat-ca-trong-1 (upload + build + restart)

```powershell
# Upload file chinh + build + restart (1 lenh)
scp E:\ai-content-command-center-final\src\app\api\channel-settings\route.ts root@163.44.192.130:/var/www/ai-content-app/ai-content-command-center-final/src/app/api/channel-settings/route.ts; ssh root@163.44.192.130 "cd /var/www/ai-content-app/ai-content-command-center-final && npm run build && pm2 restart ai-content-app"
```

---

## CACH 3: GIT (Chuyen nghiep nhat)
<a name="cach-3-git"></a>

### Thiet lap lan dau (chi lam 1 lan)

#### Tren may local:

```powershell
cd E:\ai-content-command-center-final

# Khoi tao Git
git init

# Tao file .gitignore
```

Tao file `.gitignore` voi noi dung:

```
node_modules/
.next/
.env
.env.local
*.backup-*
.DS_Store
dist/
coverage/
```

Tiep tuc:

```powershell
# Them tat ca file
git add -A

# Commit lan dau
git commit -m "Initial commit - AI Content Command Center"
```

#### Tao repo tren GitHub:

1. Vao https://github.com/new
2. Dat ten repo: `ai-content-command-center`
3. Chon **Private**
4. KHONG tick "Add README" (da co code roi)
5. Bam **Create repository**
6. Copy URL repo (VD: `https://github.com/YOUR_USERNAME/ai-content-command-center.git`)

#### Ket noi local voi GitHub:

```powershell
git remote add origin https://github.com/YOUR_USERNAME/ai-content-command-center.git
git branch -M main
git push -u origin main
```

#### Tren server (SSH qua Termius):

```bash
ssh root@163.44.192.130

# Clone repo
cd /var/www
git clone https://github.com/YOUR_USERNAME/ai-content-command-center.git ai-content-command-center-final
cd ai-content-command-center-final

# Cai dependencies
npm install

# Tao file .env rieng cho server
nano .env
# => Dan noi dung .env cua server (DATABASE_URL tro den PostgreSQL tren server, domain, etc.)

# Generate Prisma
npx prisma generate

# Build
npm run build

# Start bang PM2
pm2 start npm --name "ai-content-app" -- start
pm2 save
```

### Moi lan cap nhat sau nay (chi 3 buoc)

#### Buoc 1: Tren may local — commit va push

```powershell
cd E:\ai-content-command-center-final

# Xem file da thay doi
git status

# Them file da thay doi
git add src/app/api/channel-settings/route.ts
git add "src/app/(workspace)/channels/page.tsx"
git add src/components/content-studio/ContentStudioClient.tsx
git add src/app/api/content-studio/generate/route.ts
# Hoac them tat ca: git add -A

# Commit
git commit -m "fix: xoa kenh dong bo sheet + nang cap AI content"

# Push len GitHub
git push origin main
```

#### Buoc 2: Tren server — pull va build

```bash
ssh root@163.44.192.130
cd /var/www/ai-content-app/ai-content-command-center-final
git pull origin main
npm run build
pm2 restart ai-content-app
```

#### Hoac gop thanh 1 lenh chay tu local:

```powershell
# Push + SSH build (1 lenh duy nhat)
git push origin main; ssh root@163.44.192.130 "cd /var/www/ai-content-app/ai-content-command-center-final && git pull origin main && npm run build && pm2 restart ai-content-app"
```

---

## SAU KHI UPLOAD: BUILD VA RESTART
<a name="sau-khi-upload-build-va-restart"></a>

**BAT BUOC** phai chay sau moi lan thay doi code tren server:

```bash
# SSH vao server
ssh root@163.44.192.130

# Di chuyen den thu muc app
cd /var/www/ai-content-app/ai-content-command-center-final

# Build lai (Next.js can build lai de ap dung code moi)
npm run build

# Restart app
pm2 restart ai-content-app
```

### Khi nao can chay them lenh?

| Thay doi gi | Lenh can chay |
|------------|---------------|
| Sua file `.ts` / `.tsx` (code) | `npm run build && pm2 restart ai-content-app` |
| Sua file `.env` | `pm2 restart ai-content-app` (khong can build) |
| Them package moi (sua `package.json`) | `npm install && npm run build && pm2 restart ai-content-app` |
| Sua Prisma schema | `npx prisma generate && npx prisma migrate deploy && npm run build && pm2 restart ai-content-app` |
| Sua file tinh (anh, CSS) | `npm run build && pm2 restart ai-content-app` |

---

## KIEM TRA APP SAU DEPLOY
<a name="kiem-tra-app-sau-deploy"></a>

```bash
# 1. Kiem tra PM2 status
pm2 status
# => Mong doi: ai-content-app | status: online

# 2. Xem log (50 dong cuoi)
pm2 logs ai-content-app --lines 50
# => Kiem tra khong co error do

# 3. Test HTTP response
curl -s -o /dev/null -w "%{http_code}" https://app.wherewindsmeetvn.store/
# => Mong doi: 200

# 4. Test API channel-settings
curl -s https://app.wherewindsmeetvn.store/api/channel-settings | head -200
# => Mong doi: {"ok":true,"total":N,...}

# 5. Test DELETE kenh (thay ten kenh that)
curl -X DELETE https://app.wherewindsmeetvn.store/api/channel-settings \
  -H "Content-Type: application/json" \
  -d '{"channel_name":"Ten kenh thu"}'
# => Mong doi: {"ok":true,...}

# 6. Kiem tra memory va CPU
pm2 monit
# => Bam Ctrl+C de thoat
```

---

## XU LY LOI THUONG GAP
<a name="xu-ly-loi-thuong-gap"></a>

### Loi 1: `npm run build` that bai

```bash
# Xem loi chi tiet
npm run build 2>&1 | tail -50

# Neu loi thieu module
npm install

# Neu loi Prisma
npx prisma generate
```

### Loi 2: PM2 status "errored"

```bash
# Xem log loi
pm2 logs ai-content-app --lines 100 --err

# Thu restart
pm2 restart ai-content-app

# Neu van loi, xoa va tao lai
pm2 delete ai-content-app
pm2 start npm --name "ai-content-app" -- start
pm2 save
```

### Loi 3: Trang web tra ve 502 / 504

```bash
# Kiem tra app co chay khong
pm2 status

# Kiem tra port
ss -tlnp | grep 3000

# Kiem tra Nginx config
cat /etc/nginx/sites-enabled/default
# => proxy_pass phai tro den http://localhost:3000

# Restart Nginx
systemctl restart nginx
```

### Loi 4: Upload file nhung trang web khong thay doi

```bash
# PHAI build lai sau khi upload
cd /var/www/ai-content-app/ai-content-command-center-final
npm run build
pm2 restart ai-content-app

# Xoa cache browser: Ctrl+Shift+R
```

### Loi 5: Permission denied khi SCP/SSH

```powershell
# Kiem tra SSH key
ssh -v root@163.44.192.130

# Neu dung password, them -o flag
scp -o "PasswordAuthentication=yes" file.ts root@163.44.192.130:/path/
```

### Loi 6: Git pull conflict tren server

```bash
# Luu thay doi tren server truoc
cd /var/www/ai-content-app/ai-content-command-center-final
git stash

# Pull code moi
git pull origin main

# Ap lai thay doi server (neu can)
git stash pop
```

---

## DANH SACH FILE THUONG THAY DOI
<a name="danh-sach-file-thuong-thay-doi"></a>

| STT | File | Chuc nang |
|-----|------|-----------|
| 1 | `src/app/api/channel-settings/route.ts` | API them/sua/xoa kenh |
| 2 | `src/app/(workspace)/channels/page.tsx` | Giao dien trang kenh |
| 3 | `src/components/content-studio/ContentStudioClient.tsx` | Giao dien tao content AI |
| 4 | `src/app/api/content-studio/generate/route.ts` | API tao noi dung AI |
| 5 | `src/app/api/publish/route.ts` | API dang bai |
| 6 | `src/lib/channel-settings.ts` | Logic doc kenh tu Sheet |
| 7 | `.env` | Bien moi truong (**CHI SUA TREN SERVER, KHONG UPLOAD TU LOCAL**) |

---

## TOM TAT QUY TRINH NHANH

### Sau moi lan sua code tren may local:

**Cach nhanh nhat (SFTP):**
1. Mo Termius → tab SFTP
2. Keo file da sua sang server
3. Chuyen tab SSH → chay: `cd /var/www/ai-content-app/ai-content-command-center-final && npm run build && pm2 restart ai-content-app`

**Cach nhanh nhat (SCP + 1 lenh):**
```powershell
scp -r E:\ai-content-command-center-final\src root@163.44.192.130:/var/www/ai-content-app/ai-content-command-center-final/; ssh root@163.44.192.130 "cd /var/www/ai-content-app/ai-content-command-center-final && npm run build && pm2 restart ai-content-app"
```

**Cach nhanh nhat (Git):**
```powershell
git add -A && git commit -m "update" && git push; ssh root@163.44.192.130 "cd /var/www/ai-content-app/ai-content-command-center-final && git pull && npm run build && pm2 restart ai-content-app"
```

> **QUAN TRONG**: Luon chay `npm run build && pm2 restart ai-content-app` sau moi lan thay doi code. Neu chi upload ma khong build thi trang web se KHONG cap nhat.

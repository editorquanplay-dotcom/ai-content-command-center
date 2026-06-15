# TERMIUS - LENH DONG BO CODE LEN SERVER
# AI Content Command Center
# ============================================
# Luu file nay de tham khao moi khi can cap nhat code
# ============================================

## THONG TIN KET NOI

```
Server IP   : 163.44.192.130
Domain      : https://app.wherewindsmeetvn.store/
SSH User    : root
Thu muc local  : E:\ai-content-command-center-final\
Thu muc server : /var/var/www/ai-content-app/ai-content-command-center-final/
App name PM2   : ai-content-app (hoac ten khac - kiem tra bang: pm2 list)
```

---

## PHAN 1: DONG BO BANG SFTP (KEO THA TRONG TERMIUS)

### Buoc 1: Mo SFTP
- Mo Termius > bam tab **SFTP** (o thanh tren cung)
- Ben trai: navigate den `E:\ai-content-command-center-final\`
- Ben phai: navigate den `/var/www/ai-content-app/ai-content-command-center-final/`

### Buoc 2: Keo tha file da sua
- Tim file da sua ben trai
- Keo sang thu muc tuong ung ben phai
- Khi hoi "Overwrite?" > bam **Replace**

### Vi du keo file:
```
LOCAL (ben trai)                                    SERVER (ben phai)
src/app/api/channel-settings/route.ts          -->  src/app/api/channel-settings/route.ts
src/app/(workspace)/channels/page.tsx          -->  src/app/(workspace)/channels/page.tsx
src/components/content-studio/                 -->  src/components/content-studio/
  ContentStudioClient.tsx                             ContentStudioClient.tsx
src/app/api/content-studio/generate/route.ts   -->  src/app/api/content-studio/generate/route.ts
docs/CHANNEL_APPS_SCRIPT.gs                    -->  docs/CHANNEL_APPS_SCRIPT.gs
```

### Buoc 3: Chuyen sang tab SSH va build
- Bam tab co ten server (163.44.192.130) o thanh tren
- Hoac bam dau **+** > chon **SSH** > chon server da luu
- Chay lenh o Phan 3 ben duoi

---

## PHAN 2: DONG BO BANG LENH SSH (COPY-PASTE)

Mo tab **SSH** trong Termius (ket noi den 163.44.192.130), chay tung lenh:

### 2A. Upload tu may local bang SCP

> **LUU Y**: Cac lenh SCP chay tren **PowerShell cua MAY LOCAL (Windows)**,
> KHONG phai tren SSH cua server.
> Mo PowerShell tren Windows hoac mo 1 tab Local Terminal trong Termius.

#### Upload 1 file cu the:
```powershell
# File API channel-settings (them/sua/xoa kenh)
scp E:\ai-content-command-center-final\src\app\api\channel-settings\route.ts root@163.44.192.130:/var/www/ai-content-app/ai-content-command-center-final/src/app/api/channel-settings/route.ts

# File trang kenh (giao dien)
scp "E:\ai-content-command-center-final\src\app\(workspace)\channels\page.tsx" "root@163.44.192.130:/var/www/ai-content-app/ai-content-command-center-final/src/app/(workspace)/channels/page.tsx"

# File Content Studio (giao dien tao content AI)
scp E:\ai-content-command-center-final\src\components\content-studio\ContentStudioClient.tsx root@163.44.192.130:/var/www/ai-content-app/ai-content-command-center-final/src/components/content-studio/ContentStudioClient.tsx

# File API generate (AI tao noi dung)
scp E:\ai-content-command-center-final\src\app\api\content-studio\generate\route.ts root@163.44.192.130:/var/www/ai-content-app/ai-content-command-center-final/src/app/api/content-studio/generate/route.ts

# File API publish (dang bai)
scp E:\ai-content-command-center-final\src\app\api\publish\route.ts root@163.44.192.130:/var/www/ai-content-app/ai-content-command-center-final/src/app/api/publish/route.ts

# File doc huong dan
scp E:\ai-content-command-center-final\docs\CHANNEL_APPS_SCRIPT.gs root@163.44.192.130:/var/www/ai-content-app/ai-content-command-center-final/docs/CHANNEL_APPS_SCRIPT.gs
```

#### Upload ca thu muc src (tat ca code):
```powershell
scp -r E:\ai-content-command-center-final\src root@163.44.192.130:/var/www/ai-content-app/ai-content-command-center-final/
```

#### Upload ca thu muc docs:
```powershell
scp -r E:\ai-content-command-center-final\docs root@163.44.192.130:/var/www/ai-content-app/ai-content-command-center-final/
```

#### Upload n8n workflows:
```powershell
scp -r E:\ai-content-command-center-final\n8n-workflows root@163.44.192.130:/var/www/ai-content-app/ai-content-command-center-final/
```

---

## PHAN 3: BUILD VA RESTART (BAT BUOC SAU MOI LAN UPLOAD)

> Cac lenh nay chay tren **SSH cua SERVER** (tab SSH trong Termius)

### Lenh chuan (copy-paste nguyen khoi):
```bash
cd /var/www/ai-content-app/ai-content-command-center-final && npm run build && pm2 restart ai-content-app
```

### Neu ten PM2 khac, kiem tra truoc:
```bash
pm2 list
```
> Tim cot "name" > thay `ai-content-app` bang ten dung trong cac lenh

### Truong hop dac biet:

#### Khi sua file .env (KHONG can build):
```bash
cd /var/www/ai-content-app/ai-content-command-center-final
nano .env
# Sua xong: Ctrl+O > Enter > Ctrl+X
pm2 restart ai-content-app
```

#### Khi them package moi (sua package.json):
```bash
cd /var/www/ai-content-app/ai-content-command-center-final && npm install && npm run build && pm2 restart ai-content-app
```

#### Khi sua Prisma schema:
```bash
cd /var/www/ai-content-app/ai-content-command-center-final && npx prisma generate && npx prisma migrate deploy && npm run build && pm2 restart ai-content-app
```

---

## PHAN 4: KIEM TRA SAU DEPLOY

### Chay tren SSH server:
```bash
# 1. App co dang chay khong?
pm2 status

# 2. Xem log 50 dong cuoi (tim loi do)
pm2 logs ai-content-app --lines 50

# 3. Test trang web tra ve 200
curl -s -o /dev/null -w "HTTP Status: %{http_code}\n" https://app.wherewindsmeetvn.store/

# 4. Test API danh sach kenh
curl -s https://app.wherewindsmeetvn.store/api/channel-settings | python3 -m json.tool | head -20

# 5. Test API xoa kenh (thay ten kenh that)
curl -X DELETE https://app.wherewindsmeetvn.store/api/channel-settings \
  -H "Content-Type: application/json" \
  -d '{"channel_name":"Ten kenh thu"}'

# 6. Test API tao content
curl -s https://app.wherewindsmeetvn.store/api/publish | python3 -m json.tool

# 7. Xem memory + CPU
pm2 monit
# Bam Ctrl+C de thoat
```

---

## PHAN 5: LENH TAT-CA-TRONG-1 (CHAY TU MAY LOCAL)

> Chay tren PowerShell Windows. Upload + Build + Restart 1 lenh duy nhat.

### Cap nhat toan bo src + build:
```powershell
scp -r E:\ai-content-command-center-final\src root@163.44.192.130:/var/www/ai-content-app/ai-content-command-center-final/; ssh root@163.44.192.130 "cd /var/www/ai-content-app/ai-content-command-center-final && npm run build && pm2 restart ai-content-app"
```

### Cap nhat chi file channel-settings + build:
```powershell
scp E:\ai-content-command-center-final\src\app\api\channel-settings\route.ts root@163.44.192.130:/var/www/ai-content-app/ai-content-command-center-final/src/app/api/channel-settings/route.ts; scp "E:\ai-content-command-center-final\src\app\(workspace)\channels\page.tsx" "root@163.44.192.130:/var/www/ai-content-app/ai-content-command-center-final/src/app/(workspace)/channels/page.tsx"; ssh root@163.44.192.130 "cd /var/www/ai-content-app/ai-content-command-center-final && npm run build && pm2 restart ai-content-app"
```

### Cap nhat src + docs + n8n + build:
```powershell
scp -r E:\ai-content-command-center-final\src root@163.44.192.130:/var/www/ai-content-app/ai-content-command-center-final/; scp -r E:\ai-content-command-center-final\docs root@163.44.192.130:/var/www/ai-content-app/ai-content-command-center-final/; scp -r E:\ai-content-command-center-final\n8n-workflows root@163.44.192.130:/var/www/ai-content-app/ai-content-command-center-final/; ssh root@163.44.192.130 "cd /var/www/ai-content-app/ai-content-command-center-final && npm run build && pm2 restart ai-content-app"
```

---

## PHAN 6: THEM BIEN MOI TRUONG (.env) TREN SERVER

### Them CHANNEL_MGMT_WEBAPP_URL (de xoa kenh dong bo Sheet):
```bash
# SSH vao server
ssh root@163.44.192.130

# Mo file .env
cd /var/www/ai-content-app/ai-content-command-center-final
nano .env

# Them dong nay vao cuoi file (thay URL bang URL Apps Script cua ban):
# CHANNEL_MGMT_WEBAPP_URL="https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec"

# Luu: Ctrl+O > Enter > Ctrl+X
# Restart (khong can build khi chi sua .env):
pm2 restart ai-content-app
```

### Xem tat ca bien .env hien tai:
```bash
cat /var/www/ai-content-app/ai-content-command-center-final/.env
```

### Xem 1 bien cu the:
```bash
grep "CHANNEL_MGMT" /var/www/ai-content-app/ai-content-command-center-final/.env
grep "DATABASE_URL" /var/www/ai-content-app/ai-content-command-center-final/.env
```

---

## PHAN 7: XU LY LOI

### Loi: npm run build that bai
```bash
cd /var/www/ai-content-app/ai-content-command-center-final
npm run build 2>&1 | tail -50
# Doc dong cuoi de biet file nao loi

# Thu cai lai dependencies
npm install
npm run build
```

### Loi: PM2 "errored" hoac "stopped"
```bash
# Xem log loi
pm2 logs ai-content-app --lines 100 --err

# Restart
pm2 restart ai-content-app

# Neu van loi, xoa va tao lai
pm2 delete ai-content-app
cd /var/www/ai-content-app/ai-content-command-center-final
pm2 start npm --name "ai-content-app" -- start
pm2 save
```

### Loi: Trang web 502 Bad Gateway
```bash
# Kiem tra app chay chua
pm2 status

# Kiem tra port 3000
ss -tlnp | grep 3000

# Restart Nginx
systemctl restart nginx

# Kiem tra Nginx config
cat /etc/nginx/sites-enabled/*
# proxy_pass phai la http://localhost:3000 hoac http://127.0.0.1:3000
```

### Loi: Upload xong nhung web khong doi
```bash
# PHAI build lai!
cd /var/www/ai-content-app/ai-content-command-center-final
npm run build
pm2 restart ai-content-app

# Xoa cache tren trinh duyet: Ctrl+Shift+R
```

### Loi: Permission denied
```bash
# Cap quyen cho thu muc
chown -R root:root /var/www/ai-content-app/ai-content-command-center-final/
chmod -R 755 /var/www/ai-content-app/ai-content-command-center-final/
```

---

## PHAN 8: BANG TOM TAT NHANH

| Muon lam gi | Lenh (chay tren SSH server) |
|---|---|
| Xem app chay khong | `pm2 status` |
| Xem log | `pm2 logs ai-content-app --lines 50` |
| Restart app | `pm2 restart ai-content-app` |
| Stop app | `pm2 stop ai-content-app` |
| Build lai | `cd /var/www/ai-content-app/ai-content-command-center-final && npm run build` |
| Build + Restart | `cd /var/www/ai-content-app/ai-content-command-center-final && npm run build && pm2 restart ai-content-app` |
| Sua .env | `nano /var/www/ai-content-app/ai-content-command-center-final/.env` |
| Xem .env | `cat /var/www/ai-content-app/ai-content-command-center-final/.env` |
| Cai dependencies | `cd /var/www/ai-content-app/ai-content-command-center-final && npm install` |
| Xem disk | `df -h` |
| Xem RAM | `free -h` |
| Test web | `curl -s -o /dev/null -w "%{http_code}" https://app.wherewindsmeetvn.store/` |

---

## LUU Y QUAN TRONG

1. **KHONG upload file .env** tu may local len server (cau hinh khac nhau)
2. **LUON build lai** sau khi upload code (`npm run build`)
3. **LUON restart PM2** sau khi build (`pm2 restart ai-content-app`)
4. **Xoa cache trinh duyet** neu trang khong doi: `Ctrl+Shift+R`
5. **Neu build loi** thi web van chay code cu, khong bi sap
6. **Backup truoc khi sua** file quan trong tren server:
   ```bash
   cp route.ts route.ts.backup
   ```

# Mental Health App — Deploy Guide for Hermes Agent on VPS

## What this is
A self-contained cross-platform mental health app (PWA):
- Beck Depression Inventory test (21 categories)
- Emotion diary (8 emotions, analytics)
- Weekly reports
- Backend: Python FastAPI + PostgreSQL
- Frontend: SPA (HTML/CSS/JS) + PWA (installable on phone)
- All in Docker containers

---

## For Hermes Agent on VPS

### Task
Deploy the Mental Health App from source files to a fully working HTTPS site.

### Source files location
The entire project directory must be copied to the VPS at:
```
/opt/mental-health/
```

### How to copy to VPS (choose one)

**Option A: rsync (recommended)**
```bash
rsync -avz --progress \
  C:\__PROJECTS\mental-health-app\ \
  user@YOUR_VPS_IP:/opt/mental-health/
```

**Option B: SCP**
```bash
scp -r C:\__PROJECTS\mental-health-app user@YOUR_VPS_IP:/opt/
```

**Option C: Git**
```bash
# On local machine:
cd C:\__PROJECTS\mental-health-app
git init && git add -A && git commit -m "init"
# Push to GitHub, then on VPS:
cd /opt
git clone https://github.com/YOU/mental-health-app.git
```

### After files are on VPS

1. **Set your domain and email:**
```bash
export DOMAIN="mentalhealth.твой-домен.ru"
export EMAIL="твоя@почта.ru"
```

2. **Run the deploy script:**
```bash
cd /opt/mental-health
chmod +x deploy/scripts/deploy.sh
sudo bash deploy/scripts/deploy.sh
```

3. **That's it.** The app will be available at:
```
https://mentalhealth.твой-домен.ru/app
```

---

## What the deploy script does
1. Installs Docker + Docker Compose + Certbot
2. Generates random DB password + JWT secret
3. Creates `.env` config
4. Obtains SSL certificate from Let's Encrypt
5. Starts PostgreSQL + Backend + Nginx via Docker Compose
6. Verifies deployment

---

## Post-deployment

### Check status
```bash
docker compose -f /opt/mental-health/deploy/docker-compose.yml ps
docker compose -f /opt/mental-health/deploy/docker-compose.yml logs -f backend
```

### Restart after code update
```bash
cd /opt/mental-health/deploy
docker compose down
docker compose up -d --build
```

### Backup database
```bash
docker exec -t mental-health-db-1 pg_dump -U mentalhealth mentalhealth > backup.sql
```

---

## If no domain (IP-only access)

Edit `deploy/nginx/conf.d/app.conf`:
- Remove the HTTPS server block
- Keep only the HTTP (port 80) server block
- Remove SSL-related lines
- Skip certbot step

Then access via `http://YOUR_VPS_IP/app`

---

## Architecture

```
Internet → Nginx (:443) → FastAPI (:8000) → PostgreSQL (:5432)
                ↓
         Static files (PWA icons, manifest, sw.js)
```

- **Nginx**: SSL termination, static files, rate limiting, gzip
- **FastAPI**: 12 API endpoints, JWT auth, serves SPA frontend
- **PostgreSQL**: User data, test results, emotion entries
- **PWA**: Installable on iOS/Android home screen via manifest + service worker

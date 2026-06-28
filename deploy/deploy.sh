#!/bin/bash
# ================================================================
# Deploy Mental Health App на VPS (Debian/Ubuntu)
# Использование: bash deploy.sh
# ================================================================
set -e

APP_DIR="/opt/mental-health-app"
DOMAIN="${1:-localhost}"
USER="${2:-www-data}"

echo "=== 1. Установка зависимостей ==="
apt-get update
apt-get install -y python3 python3-pip python3-venv nginx certbot python3-certbot-nginx

echo "=== 2. Копирование проекта ==="
mkdir -p $APP_DIR
cp -r ../backend $APP_DIR/backend
cp -r ../frontend-web $APP_DIR/frontend-web
mkdir -p $APP_DIR/backend/static/icons
cp ../backend/static/icons/*.png $APP_DIR/backend/static/icons/

echo "=== 3. Настройка виртуального окружения ==="
cd $APP_DIR/backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
pip install gunicorn

echo "=== 4. Создание systemd-сервиса ==="
cat > /etc/systemd/system/mental-health.service << 'SERVICE'
[Unit]
Description=Mental Health App (FastAPI)
After=network.target

[Service]
Type=simple
User=www-data
WorkingDirectory=/opt/mental-health-app/backend
ExecStart=/opt/mental-health-app/backend/venv/bin/gunicorn -k uvicorn.workers.UvicornWorker -w 4 -b 127.0.0.1:8000 main:app
Restart=always
RestartSec=5
Environment=DATABASE_URL=sqlite:///./mental_health_prod.db

[Install]
WantedBy=multi-user.target
SERVICE

systemctl daemon-reload
systemctl enable mental-health
systemctl start mental-health

echo "=== 5. Настройка Nginx ==="
cat > /etc/nginx/sites-available/mental-health << 'NGINX'
server {
    listen 80;
    server_name _;

    client_max_body_size 10M;

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
        proxy_send_timeout 60s;
    }

    location /static/ {
        alias /opt/mental-health-app/backend/static/;
        expires 30d;
        add_header Cache-Control "public, immutable";
    }

    location = /manifest.json {
        root /opt/mental-health-app/frontend-web;
        expires 1d;
    }

    location = /sw.js {
        root /opt/mental-health-app/frontend-web;
        expires 0;
        add_header Cache-Control "no-cache";
    }
}
NGINX

ln -sf /etc/nginx/sites-available/mental-health /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx

echo "=== 6. SSL (Let's Encrypt) ==="
if [ "$DOMAIN" != "localhost" ]; then
    certbot --nginx -d $DOMAIN --non-interactive --agree-tos -m admin@$DOMAIN || echo "SSL не настроен — проверь DNS"
fi

echo ""
echo "=== ✅ ГОТОВО ==="
echo "Приложение: http://localhost -> https://$DOMAIN"
echo "PWA: добавь на главный экран телефона"
echo ""
echo "=== Проверка ==="
curl -s http://127.0.0.1:8000/health

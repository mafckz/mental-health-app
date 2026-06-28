#!/bin/bash
# ================================================================
# Деплой для запуска через Hermes Agent на VPS
# ================================================================
# Запускать на VPS командой:
#   bash /root/deploy-mental-health.sh
# ================================================================

set -e

APP_DIR="/opt/mental-health-app"
REPO_URL="${1:-https://github.com/youruser/mental-health-app.git}"
DOMAIN="${2:-localhost}"
ADMIN_EMAIL="${3:-admin@example.com}"

echo "🚀 Деплой Mental Health App"
echo "============================"
echo "Директория: $APP_DIR"
echo "Домен: $DOMAIN"

# 1. Системные пакеты
echo ""
echo "📦 Устанавливаю зависимости..."
apt-get update -qq
apt-get install -y -qq python3 python3-pip python3-venv nginx certbot python3-certbot-nginx git curl 2>&1 | tail -1

# 2. Клонирование / обновление
if [ -d "$APP_DIR/.git" ]; then
    echo "🔄 Обновляю проект..."
    cd $APP_DIR
    git pull
else
    echo "📥 Клонирую проект..."
    git clone $REPO_URL $APP_DIR 2>/dev/null || {
        echo "⚠️  Git-репозиторий недоступен, создаю пустой проект"
        mkdir -p $APP_DIR
    }
fi

# 3. Создаём структуру если git не сработал
mkdir -p $APP_DIR/backend/static/icons
mkdir -p $APP_DIR/frontend-web

# 4. Виртуальное окружение
echo "🐍 Настраиваю Python..."
cd $APP_DIR/backend
python3 -m venv venv 2>/dev/null || true
source venv/bin/activate 2>/dev/null || source $APP_DIR/backend/venv/bin/activate

# Устанавливаем зависимости
if [ -f "requirements.txt" ]; then
    pip install -q -r requirements.txt
fi
pip install -q gunicorn uvicorn 2>&1 | tail -1

# 5. Создаём БД
echo "🗄️  Инициализирую базу данных..."
touch mental_health_prod.db
chmod 664 mental_health_prod.db

# 6. systemd-сервис
echo "⚙️  Настраиваю systemd..."
cat > /etc/systemd/system/mental-health.service << 'SERVICE'
[Unit]
Description=Mental Health App (FastAPI + Gunicorn)
After=network.target

[Service]
Type=simple
User=www-data
Group=www-data
WorkingDirectory=/opt/mental-health-app/backend
ExecStart=/opt/mental-health-app/backend/venv/bin/gunicorn \
    -k uvicorn.workers.UvicornWorker \
    -w 4 \
    -b 127.0.0.1:8000 \
    --timeout 120 \
    --access-logfile /var/log/mental-health/access.log \
    --error-logfile /var/log/mental-health/error.log \
    main:app
Restart=always
RestartSec=5
Environment=DATABASE_URL=sqlite:///./mental_health_prod.db
Environment=JWT_SECRET=prod_secret_key_change_me_$(date +%s)

[Install]
WantedBy=multi-user.target
SERVICE

mkdir -p /var/log/mental-health
chown -R www-data:www-data /var/log/mental-health
chown -R www-data:www-data $APP_DIR

systemctl daemon-reload
systemctl enable mental-health
systemctl restart mental-health

echo "✅ Сервис запущен: $(systemctl is-active mental-health)"

# 7. Nginx
echo "🌐 Настраиваю Nginx..."
cat > /etc/nginx/sites-available/mental-health << 'NGINX'
server {
    listen 80;
    server_name _;

    client_max_body_size 10M;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;

    location / {
        proxy_pass http://127.0.0.1:8000;
    }

    location /static/ {
        alias /opt/mental-health-app/backend/static/;
        expires 30d;
        add_header Cache-Control "public, immutable, max-age=2592000";
    }

    location /manifest.json {
        alias /opt/mental-health-app/frontend-web/manifest.json;
        expires 7d;
    }

    location /sw.js {
        alias /opt/mental-health-app/frontend-web/sw.js;
        expires 0;
        add_header Cache-Control "no-cache, must-revalidate";
    }
}
NGINX

ln -sf /etc/nginx/sites-available/mental-health /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx

echo "✅ Nginx запущен"

# 8. SSL (если есть домен)
if [ "$DOMAIN" != "localhost" ]; then
    echo "🔒 Настраиваю SSL через Let's Encrypt..."
    certbot --nginx -d $DOMAIN --non-interactive --agree-tos -m $ADMIN_EMAIL 2>&1 || echo "SSL не настроен"
fi

# 9. Проверка
echo ""
echo "================================"
echo "✅ ДЕПЛОЙ ЗАВЕРШЁН"
echo "================================"
echo "Приложение: http://$DOMAIN -> https://$DOMAIN"
echo "API health: http://localhost:8000/health"
echo "Логи: journalctl -u mental-health -f"
echo ""
echo "📱 Для PWA: открой на телефоне https://$DOMAIN/app"
echo "   и выбери «Добавить на главный экран»"

#!/bin/bash
# ═══════════════════════════════════════════════════════════════
# Mental Health App — VPS Deployment Script
# Run this on YOUR VPS (via Hermes agent or SSH)
# ═══════════════════════════════════════════════════════════════
set -euo pipefail

echo "🚀 Starting Mental Health App deployment..."

# ─── Configuration ───────────────────────────────────────────
APP_DIR="/opt/mental-health"
DOMAIN="${DOMAIN:-mentalhealth.example.ru}"   # CHANGE THIS!
EMAIL="${EMAIL:-admin@example.ru}"            # For Let's Encrypt
DB_PASSWORD="${DB_PASSWORD:-$(openssl rand -hex 16)}"
SECRET_KEY="${SECRET_KEY:-$(openssl rand -hex 32)}"

echo "📁 App directory: $APP_DIR"
echo "🌐 Domain: $DOMAIN"

# ─── 1. System dependencies ──────────────────────────────────
echo "📦 Installing system packages..."
sudo apt-get update -qq
sudo apt-get install -y -qq \
    docker.io docker-compose-v2 \
    nginx certbot python3-certbot-nginx \
    curl git

sudo systemctl enable --now docker

# ─── 2. Create app directory ─────────────────────────────────
sudo mkdir -p "$APP_DIR"
sudo chown -R $USER:$USER "$APP_DIR"

# ─── 3. Copy project files ──────────────────────────────────
# (Use rsync or git clone — example with git)
echo "📥 Deploying code..."
cd "$APP_DIR"

# Option A: git clone
# git clone https://github.com/YOUR/mental-health-app.git .

# Option B: Assume files already copied to /opt/mental-health/
if [ ! -f "deploy/docker-compose.yml" ]; then
    echo "❌ Project files not found in $APP_DIR"
    echo "   Please copy the entire project directory first, then re-run."
    exit 1
fi

# ─── 4. Configure environment ────────────────────────────────
echo "⚙️  Configuring environment..."
cat > "$APP_DIR/deploy/.env" << EOF
DB_USER=mentalhealth
DB_PASSWORD=$DB_PASSWORD
DB_NAME=mentalhealth
SECRET_KEY=$SECRET_KEY
DOMAIN=$DOMAIN
EOF

# ─── 5. Update nginx config with actual domain ───────────────
sed -i "s/YOUR_DOMAIN/$DOMAIN/g" "$APP_DIR/deploy/nginx/conf.d/app.conf"
sed -i "s/server_name _;/server_name $DOMAIN;/g" "$APP_DIR/deploy/nginx/conf.d/app.conf"

# ─── 6. SSL Certificate (Let's Encrypt) ──────────────────────
echo "🔒 Setting up SSL..."
if [ ! -d "/etc/letsencrypt/live/$DOMAIN" ]; then
    # Stop any process on port 80
    sudo docker compose -f "$APP_DIR/deploy/docker-compose.yml" down 2>/dev/null || true
    
    sudo certbot certonly --standalone \
        --non-interactive --agree-tos \
        --email "$EMAIL" \
        -d "$DOMAIN" \
        --preferred-challenges http || {
        echo "⚠️  SSL not obtained. Run separately:"
        echo "   sudo certbot certonly --standalone -d $DOMAIN"
    }
fi

# ─── 7. Start services ───────────────────────────────────────
echo "🐳 Starting Docker services..."
cd "$APP_DIR/deploy"
sudo docker compose up -d

echo ""
echo "⏳ Waiting for services to be healthy..."
sleep 10

# ─── 8. Verify deployment ────────────────────────────────────
echo "🔍 Verifying..."
if curl -sf http://localhost/health > /dev/null 2>&1; then
    echo "✅ Backend is healthy!"
else
    echo "⚠️  Backend check failed. Check logs: sudo docker compose -f $APP_DIR/deploy/docker-compose.yml logs backend"
fi

# ─── 9. Summary ──────────────────────────────────────────────
echo ""
echo "══════════════════════════════════════════════════════════"
echo "  ✅ Mental Health App Deployed!"
echo "══════════════════════════════════════════════════════════"
echo ""
echo "  🌐 URL:  https://$DOMAIN/app"
echo "  📊 API:  https://$DOMAIN/api/"
echo "  💾 DB:   PostgreSQL (container: db)"
echo ""
echo "  📋 Useful commands:"
echo "     docker compose -f $APP_DIR/deploy/docker-compose.yml logs -f"
echo "     docker compose -f $APP_DIR/deploy/docker-compose.yml restart backend"
echo "     docker compose -f $APP_DIR/deploy/docker-compose.yml down"
echo ""
echo "  🔑 DB password (saved in .env): $DB_PASSWORD"
echo "  🔐 JWT secret: $SECRET_KEY"
echo ""
echo "══════════════════════════════════════════════════════════"

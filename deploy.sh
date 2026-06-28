#!/bin/bash
# ═══════════════════════════════════════════════════════
# Mental Health App — Deploy Script for VPS (Hermes)
# ═══════════════════════════════════════════════════════
# Run this ONCE on your VPS via Hermes terminal:
#   bash /opt/mental-health/deploy.sh
#
# Prerequisites:
#   - Ubuntu/Debian VPS (8 GB RAM, 100 GB SSD)
#   - Docker + Docker Compose installed
#   - Ports 80 and 443 open
#   - Domain pointed to VPS IP (for HTTPS)
# ═══════════════════════════════════════════════════════

set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${GREEN}╔═══════════════════════════════════════╗${NC}"
echo -e "${GREEN}║  Mental Health App — Deploy to VPS  ║${NC}"
echo -e "${GREEN}╚═══════════════════════════════════════╝${NC}"
echo ""

# ─── 1. Check Docker ───
if ! command -v docker &>/dev/null; then
    echo -e "${YELLOW}[1/5] Installing Docker...${NC}"
    curl -fsSL https://get.docker.com | bash
    systemctl enable docker --now
else
    echo -e "${GREEN}[1/5] Docker: OK${NC}"
fi

if ! command -v docker-compose &>/dev/null && ! docker compose version &>/dev/null; then
    echo -e "${YELLOW}Installing Docker Compose...${NC}"
    apt-get update && apt-get install -y docker-compose-plugin
fi

# ─── 2. Create project directory ───
echo -e "${GREEN}[2/5] Creating project structure...${NC}"
mkdir -p /opt/mental-health/data
cd /opt/mental-health

# ─── 3. Generate PWA icons (simple SVG-based PNG) ───
echo -e "${GREEN}[3/5] Generating PWA icons...${NC}"
mkdir -p frontend-web/icons

# Create a minimal icon using Python (no external tools needed)
python3 -c "
import struct, zlib

def create_png(width, height, color=(75, 123, 236)):
    '''Minimal PNG: solid color + brain emoji-ish circle'''
    # Just a solid color square — works for PWA icon
    def chunk(ctype, data):
        c = ctype + data
        return struct.pack('>I', len(data)) + c + struct.pack('>I', zlib.crc32(c) & 0xffffffff)

    raw = b''
    for y in range(height):
        raw += b'\\x00'  # filter byte
        for x in range(width):
            r, g, b = color
            raw += bytes([r, g, b, 255])

    ihdr = struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0)
    return (b'\\x89PNG\\r\\n\\x1a\\n' +
            chunk(b'IHDR', ihdr) +
            chunk(b'IDAT', zlib.compress(raw)) +
            chunk(b'IEND', b''))

for size, name in [(192, 'icon-192.png'), (512, 'icon-512.png')]:
    with open(f'frontend-web/icons/{name}', 'wb') as f:
        f.write(create_png(size, size))
    print(f'  Created {name} ({size}x{size})')
"
echo -e "${GREEN}  Icons OK${NC}"

# ─── 4. Set domain (ask user or use IP) ───
DOMAIN="${1:-localhost}"
echo -e "${GREEN}[4/5] Configuring for: ${DOMAIN}${NC}"

# Update Caddyfile with domain
cat > Caddyfile <<CADDY_EOF
# Mental Health App — Caddy config
# Domain: ${DOMAIN}

${DOMAIN} {
    redir / /app

    handle /manifest.json {
        root * /srv
        file_server
    }
    handle /sw.js {
        root * /srv
        file_server
    }
    handle /icons/* {
        root * /srv
        file_server
    }

    handle /app {
        reverse_proxy app:8000
    }
    handle /app/* {
        reverse_proxy app:8000
    }

    handle /api/* {
        reverse_proxy app:8000
    }

    handle /health {
        reverse_proxy app:8000
    }

    handle {
        redir / /app
    }

    header {
        X-Content-Type-Options nosniff
        X-Frame-Options DENY
        -Server
    }

    encode gzip
}
CADDY_EOF

# ─── 5. Build & Launch ───
echo -e "${GREEN}[5/5] Building & starting...${NC}"
docker compose up -d --build

echo ""
echo -e "${GREEN}╔═══════════════════════════════════════╗${NC}"
echo -e "${GREEN}║  ✅ Deploy complete!                ║${NC}"
echo -e "${GREEN}║                                     ║${NC}"
echo -e "${GREEN}║  Open: https://${DOMAIN}/app        ║${NC}"
echo -e "${GREEN}║  Status: docker compose ps           ║${NC}"
echo -e "${GREEN}║  Logs:   docker compose logs -f      ║${NC}"
echo -e "${GREEN}╚═══════════════════════════════════════╝${NC}"

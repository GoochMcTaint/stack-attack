#!/bin/bash
# Stack Attack match server installer for Debian 12+ or Ubuntu 24.04+.
# Run as root. Safe to run again: it updates the server and keeps everyone's ratings.
set -euo pipefail
PORT=8080
DIR=/opt/stack-attack
say() { echo; echo "== $*"; }

[ "$(id -u)" = 0 ] || { echo "Please run this as root."; exit 1; }
command -v apt-get >/dev/null || { echo "This installer needs Debian or Ubuntu."; exit 1; }

major() { command -v node >/dev/null && node -p 'process.versions.node.split(".")[0]' || echo 0; }
if [ "$(major)" -lt 18 ]; then
  say "Installing Node.js (this can take a few minutes)"
  export DEBIAN_FRONTEND=noninteractive
  # A brand new server may still be running its own updates, so wait for those.
  apt-get -o DPkg::Lock::Timeout=600 update -q
  apt-get -o DPkg::Lock::Timeout=600 install -y -q --no-install-recommends nodejs curl
fi
[ "$(major)" -ge 18 ] || { echo "This system's Node.js is too old. Reinstall the server with Debian 13 and try again."; exit 1; }

say "Installing the match server"
mkdir -p "$DIR/server" "$DIR/dist"
base64 -d <<'DATA' | gunzip > "$DIR/server/server.mjs.new"
@SERVER@
DATA
base64 -d <<'DATA' | gunzip > "$DIR/dist/stack-attack.html"
@PAGE@
DATA
mv "$DIR/server/server.mjs.new" "$DIR/server/server.mjs"
chmod -R a+rX "$DIR"

cat > /etc/systemd/system/stack-attack.service <<UNIT
[Unit]
Description=Stack Attack match server
After=network-online.target
Wants=network-online.target

[Service]
ExecStart=$(command -v node) $DIR/server/server.mjs
Environment=PORT=$PORT RATINGS=/var/lib/stack-attack/ratings.json
Restart=always
RestartSec=3
# Runs as its own throwaway user that can write only its ratings file.
DynamicUser=yes
StateDirectory=stack-attack
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
NoNewPrivileges=yes
MemoryMax=350M

[Install]
WantedBy=multi-user.target
UNIT

if command -v ufw >/dev/null && ufw status | grep -q "Status: active"; then
  say "Opening port $PORT in the firewall"
  ufw allow "$PORT/tcp"
fi

say "Starting"
systemctl daemon-reload
systemctl enable stack-attack
systemctl restart stack-attack

for _ in $(seq 20); do
  if (exec 3<>"/dev/tcp/127.0.0.1/$PORT") 2>/dev/null; then
    IP=$(hostname -I | tr ' ' '\n' | grep -E '^[0-9]+\.' | grep -vE '^(10|127|192\.168|172\.(1[6-9]|2[0-9]|3[01]))\.' | head -1 || true)
    echo
    echo "SUCCESS. The match server is running and will restart by itself."
    echo "Server address:   ${IP:-(see your hosting page)}"
    echo "Play in a browser: http://${IP:-your-server-ip}:$PORT"
    exit 0
  fi
  sleep 1
done
echo "The server did not start. Please copy the lines below and send them to whoever helps you:"
journalctl -u stack-attack -n 30 --no-pager
exit 1

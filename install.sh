#!/bin/sh
# OpenFi One-Line Installer for OpenWrt (SSH)
# Usage:
#   Universal Lua/ucode collector:
#     wget -qO- https://raw.githubusercontent.com/vinaykrofficial/OpenFi/main/install.sh | sh
#   Optional Rust collector (aarch64 / x86_64):
#     wget -qO- https://raw.githubusercontent.com/vinaykrofficial/OpenFi/main/install.sh | sh -s -- --rust
#   Safe 5-minute Try Mode (auto-reverts & deletes itself after 5 min):
#     wget -qO- https://raw.githubusercontent.com/vinaykrofficial/OpenFi/main/install.sh | sh -s -- --try

set -e

REPO="vinaykrofficial/OpenFi"
TAG="${OPENFI_TAG:-v0.2.12-beta}"
USE_RUST=0
TRY_MODE=0
TRY_SECS=300
for arg in "$@"; do
  case "$arg" in
    --rust) USE_RUST=1 ;;
    --try)  TRY_MODE=1 ;;
  esac
done

echo "=== OpenFi Installer ($TAG) ==="

# 1. Install runtime dependencies (apk or opkg)
if command -v apk >/dev/null 2>&1; then
  echo "[1/4] Detected apk-tools — installing dependencies..."
  apk update >/dev/null 2>&1 || true
  apk add ucode lua luci-lib-jsonc luci-lib-nixio rpcd uhttpd iw curl tar >/dev/null 2>&1 || true
elif command -v opkg >/dev/null 2>&1; then
  echo "[1/4] Detected opkg — installing dependencies..."
  opkg update >/dev/null 2>&1 || true
  opkg install ucode lua luci-lib-jsonc luci-lib-nixio rpcd uhttpd iw curl tar >/dev/null 2>&1 || true
else
  echo "Error: Neither apk nor opkg found."
  exit 1
fi

# 2. Download & extract OpenFi Web UI + Lua/ucode bundle
TMP_DIR="/tmp/openfi-install"
rm -rf "$TMP_DIR"
mkdir -p "$TMP_DIR"

DL_URL="https://github.com/$REPO/releases/download/$TAG/openfi-lua-ucode-all.tar.gz"
echo "[2/4] Downloading $DL_URL ..."
if command -v curl >/dev/null 2>&1; then
  curl -fsSL "$DL_URL" -o "$TMP_DIR/openfi.tar.gz"
else
  wget -qO "$TMP_DIR/openfi.tar.gz" "$DL_URL"
fi

tar -xzf "$TMP_DIR/openfi.tar.gz" -C /
chmod +x /etc/init.d/unifi-lookout /usr/libexec/rpcd/unifi-lookout /usr/share/unifi-lookout/collector.lua /usr/share/unifi-lookout/hw_detect.uc 2>/dev/null || true

# 3. Optional Rust collector binary
if [ "$USE_RUST" -eq 1 ]; then
  ARCH="$(uname -m)"
  case "$ARCH" in
    aarch64) BIN="openfi-collector-aarch64-musl" ;;
    x86_64)  BIN="openfi-collector-x86_64-musl" ;;
    *)       echo "Warning: No prebuilt Rust binary for $ARCH — keeping Lua/ucode."; BIN="" ;;
  esac
  if [ -n "$BIN" ]; then
    echo "[3/4] Downloading Rust collector ($BIN)..."
    RUST_URL="https://github.com/$REPO/releases/download/$TAG/$BIN"
    if command -v curl >/dev/null 2>&1; then
      curl -fsSL "$RUST_URL" -o /usr/sbin/openfi-collector
    else
      wget -qO /usr/sbin/openfi-collector "$RUST_URL"
    fi
    chmod +x /usr/sbin/openfi-collector
    echo "Rust collector installed at /usr/sbin/openfi-collector"
  fi
else
  echo "[3/4] Using universal Lua/ucode collector (pass --rust for native binary)."
fi

# 4. Enable & start services
echo "[4/4] Starting OpenFi & reloading rpcd..."
/etc/init.d/rpcd reload 2>/dev/null || true
if [ "$TRY_MODE" -eq 1 ]; then
  /etc/init.d/unifi-lookout start 2>/dev/null || true
  EXPIRES="$(( $(date +%s) + TRY_SECS ))"
  echo "{\"try\":true,\"expiresAt\":$EXPIRES,\"durationSec\":$TRY_SECS}" > /www/openfi/try.json
  cat > /tmp/openfi-try-watchdog.sh <<'EOF'
#!/bin/sh
trap '' HUP
sleep 300
if [ -f /tmp/openfi-keep ]; then
  /etc/init.d/unifi-lookout enable 2>/dev/null || true
  rm -f /tmp/openfi-keep /www/openfi/try.json /tmp/openfi-try-watchdog.sh
  exit 0
fi
/etc/init.d/unifi-lookout stop 2>/dev/null || true
/etc/init.d/unifi-lookout disable 2>/dev/null || true
rm -rf /www/openfi /usr/share/unifi-lookout /usr/share/rpcd/acl.d/unifi-lookout.json /etc/init.d/unifi-lookout /etc/config/unifi-lookout /usr/libexec/rpcd/unifi-lookout /usr/sbin/openfi-collector /tmp/unifi-lookout /tmp/openfi-try-watchdog.sh
/etc/init.d/rpcd reload 2>/dev/null || true
EOF
  chmod +x /tmp/openfi-try-watchdog.sh
  if command -v nohup >/dev/null 2>&1; then
    nohup /tmp/openfi-try-watchdog.sh </dev/null >/dev/null 2>&1 &
  else
    /tmp/openfi-try-watchdog.sh </dev/null >/dev/null 2>&1 &
  fi
  echo ""
  echo "=== OpenFi TRY MODE Active (Auto-removes in 5 min!) ==="
  echo "Keep permanently: touch /tmp/openfi-keep"
else
  /etc/init.d/unifi-lookout enable 2>/dev/null || true
  /etc/init.d/unifi-lookout restart 2>/dev/null || true
  rm -f /www/openfi/try.json
fi
rm -rf "$TMP_DIR"

LAN_IP="$(uci -q get network.lan.ipaddr || echo '192.168.2.1')"
echo ""
echo "=== OpenFi Ready! ==="
echo "Web UI: http://$LAN_IP/openfi/$([ "$TRY_MODE" -eq 1 ] && echo '?try=1')"
echo "Uninstall: rm -rf /www/openfi /www/unifi-lookout /usr/share/unifi-lookout /etc/init.d/unifi-lookout /usr/libexec/rpcd/unifi-lookout /usr/sbin/openfi-collector && /etc/init.d/rpcd reload"

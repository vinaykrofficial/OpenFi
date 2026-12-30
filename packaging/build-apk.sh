#!/bin/sh
# Build an OpenWrt 25+ apk-tools v3 package (.apk) for OpenFi on Ubuntu/Linux CI.
set -eu
umask 022
cd "$(dirname "$0")/.."

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

rev=b5a31c0d865342ad80be10d68f1bb3d3ad9b0866 # OpenWrt 25.12 apk-tools 3.0.5
src="$work/apk-tools-$rev"
curl -fsSL --retry 3 "https://codeload.github.com/alpinelinux/apk-tools/tar.gz/$rev" -o "$work/src.tgz"
echo "598056e338fa96af030b0f6f2127cc7df151e6f078b0e44a5cae95cc4bba1f79  $work/src.tgz" | sha256sum -c -
tar -xzf "$work/src.tgz" -C "$work"

python3 -m venv "$work/env"
export PATH="$work/env/bin:$PATH"
python -m pip install -q meson==1.12.1 ninja==1.13.2

# Emit root:root without fakeroot/sudo
python - "$src/src/app_mkpkg.c" <<'PY'
from pathlib import Path
import sys
p = Path(sys.argv[1])
s = p.read_text()
for field, ident in [('user', 'uid'), ('group', 'gid')]:
    expr = f'apk_id_cache_resolve_{field}(idc, fi.{ident})'
    assert s.count(expr) == 2
    s = s.replace(expr, 'APK_BLOB_STRLIT("root")')
p.write_text(s)
PY

meson setup "$work/build" "$src" -Dlua=disabled -Dhelp=disabled -Dpython=disabled -Dtests=disabled -Ddocs=disabled -Durl_backend=wget -Dzstd=disabled
ninja -C "$work/build" --quiet
apk="$work/build/src/apk"

name="openfi"
raw_ver="${VERSION:-0.1.1-r1}"
ver="$(echo "$raw_ver" | sed 's/^v//; s/-alpha$/-r1/; s/-beta$/-r1/')"
file="$name-$ver.apk"

mkdir -p "$work/files" dist
tar -xzf dist/openfi-lua-ucode-all.tar.gz -C "$work/files"
chmod +x "$work/files/etc/init.d/unifi-lookout" "$work/files/usr/libexec/rpcd/unifi-lookout" \
  "$work/files/usr/share/unifi-lookout/collector.lua" "$work/files/usr/share/unifi-lookout/hw_detect.uc" 2>/dev/null || true

export SOURCE_DATE_EPOCH="${SOURCE_DATE_EPOCH:-1704067200}"
"$apk" mkpkg --no-xattrs --compression deflate -F "$work/files" -o "dist/$file" \
  -I "name:$name" -I "version:$ver" -I "arch:noarch" \
  -I "description:OpenFi - modern, lightweight web console and LuCI replacement for OpenWrt" \
  -I "depends:ucode lua luci-lib-jsonc luci-lib-nixio rpcd uhttpd iw" \
  -s post-install:packaging/scripts/postinst.sh \
  -s post-upgrade:packaging/scripts/postinst.sh \
  -s pre-deinstall:packaging/scripts/prerm.sh

"$apk" verify --allow-untrusted "dist/$file"
echo "Verified unsigned dist/$file"

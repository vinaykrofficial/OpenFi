#!/bin/sh
[ -n "${IPKG_INSTROOT:-}" ] && exit 0
chmod +x /etc/init.d/unifi-lookout /usr/libexec/rpcd/unifi-lookout /usr/share/unifi-lookout/collector.lua /usr/share/unifi-lookout/hw_detect.uc 2>/dev/null || true
/etc/init.d/unifi-lookout enable 2>/dev/null || true
/etc/init.d/unifi-lookout restart 2>/dev/null || true
/etc/init.d/rpcd reload 2>/dev/null || true
exit 0

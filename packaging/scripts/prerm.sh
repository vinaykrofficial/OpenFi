#!/bin/sh
[ -n "${IPKG_INSTROOT:-}" ] && exit 0
/etc/init.d/unifi-lookout stop 2>/dev/null || true
/etc/init.d/unifi-lookout disable 2>/dev/null || true
exit 0

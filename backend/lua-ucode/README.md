# Lua / ucode Backend Collector (Phase 1 — Active)

Ultra-lightweight native OpenWrt backend using:
- **`hw_detect.uc`** (`ucode`): Dynamic JIDU **6101 / 6J01 / 6J11** detection (both **MediaTek `mt76`** and **Qualcomm `ath11k`**), WAN/LAN discovery, DSA port states.
- **`collector.lua`** (`lua` + `luci-lib-jsonc` + `luci-lib-nixio`): Periodic ring-buffer collection (RAM `/tmp/unifi-lookout` with periodic flush to `/etc/unifi-lookout/data` to avoid flash wear).
- **`rpcd/unifi-lookout`**: Exposes the `unifi-lookout` JSON-RPC object on `/ubus`.
- **`init.d/unifi-lookout`**: `procd` managed service.

## Packaging

- OpenWrt 23.05 / 24.10: `packaging/ipk/Makefile`
- OpenWrt Snapshot / 25+: `packaging/apk/APKBUILD`

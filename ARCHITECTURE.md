# Architecture — UniFi-LookOUT OpenWrt (Alpha)

## 1. Primary Hardware Target Matrix (JIDU Family)

Both **MediaTek** and **Qualcomm** variants are first-class targets via dynamic runtime detection (`backend/lua-ucode/usr/share/unifi-lookout/hw_detect.uc`):

| Model Family | Chipset Platform | Wireless Driver | Notes |
| :--- | :--- | :--- | :--- |
| **JIDU 6101** | Qualcomm IPQ / MediaTek variants | `ath11k` / `mt76` | Detected dynamically via `ubus call system board` + `/proc/device-tree/model` |
| **JIDU 6J01** | Qualcomm IPQ / MediaTek variants | `ath11k` / `mt76` | Multi-AP interface discovery via `iw dev` (never hardcoded `wlan0`/`wlan1`) |
| **JIDU 6J11** | Qualcomm IPQ / MediaTek variants | `ath11k` / `mt76` | Handles both DSA (`lan1..lan4`, `wan`) and swconfig port layouts |

### Runtime Auto-Detection Strategy
1. **Board / SoC / Firmware:** `ubus call system board` (`model`, `board_name`, `release.description`, `kernel`).
2. **WAN & LAN Discovery:** `ubus call network.interface dump` + `/proc/net/route` (handles `wan`, `pppoe-wan`, `wwan0`, USB tethering, `br-lan`).
3. **Wi-Fi Radios & APs:** `iw dev` + `ubus call network.wireless status` (works cleanly across `phy0-ap0`, `phy1-ap0`, `wlan0`, `wlan1`).
4. **Physical Ports:** Read `/sys/class/net/<port>/{operstate,speed,duplex,statistics/*}` for DSA ports (`lan1`..`lan4`, `wan`, `eth0`..`eth4`).
5. **Firewall & Blocking:** Native `fw4` (`nftables`) atomic set `inet unifi_lookout_block { blocked_macs }` with `iptables` fallback.

## 2. Shared Collector API Contract (`ubus` object: `unifi-lookout`)

Whether the active backend is **`backend/lua-ucode`** (Phase 1) or **`backend/native/{go,rust}`** (Phase 2), it exposes the exact same JSON-RPC contract over OpenWrt `rpcd` / `/ubus`:

| Method | Description |
| :--- | :--- |
| `status` | Router health (CPU, RAM, temp, conntrack, uptime), board/SoC metadata, active WAN/ISP info, RJ45 port states |
| `traffic` | Right-aligned time series for `5m`, `1h`, `24h`, `7d`, `30d` (Internet + Wi-Fi + active connections) |
| `clients` | Active + offline 24h clients with OUI/brand, resolved hostname, signal, rate, RX/TX, blocked state, VPN routing tag |
| `client_action` | Block/unblock MAC (`nftables`), rename, assign per-device VPN (`direct`/`wireguard`/`tailscale`), start 30s `.pcap` |
| `radios` | Dynamic Wi-Fi radios (`2.4 GHz` / `5 GHz` / `6 GHz`), channel, width, TX power, retries, client scatter |
| `topology` | Tree graph: ISP → Gateway → Switch/Ports & Radios → Mesh/APs → Clients with live link speeds |
| `connections` | Live connection feed (`src`, `dst`, `proto`, `port`, `app`, `asn`, `country`, `bytes`) |
| `datamap` | Geo/ASN breakdown: home coords, arcs, countries, carrier waffle share, server operators, placements |
| `insights` | 30-day uptime bars, evening latency, outage log, 7×24 activity heatmap, daily usage |
| `adguard` | AdGuard Home status, stats, protection toggles, upstream DoH config, service action |
| `adblock_lean` | `adblock-lean-plus` Overview, Statistics, Lists, Log, domain checker, control action |
| `logs` | Per-device bandwidth/DNS summary + searchable system/router/connectivity events |

All standard A–Z LuCI settings talk directly to OpenWrt's built-in `ubus` objects (`uci`, `network`, `firewall`, `system`, `file`, `luci-rpc`, `service`, `package`), requiring zero duplication in the collector.

## 3. Swapping Lua/ucode ↔ Go/Rust Later

1. Build the Go or Rust binary from `backend/native/go` or `backend/native/rust`.
2. Install it as `/usr/libexec/rpcd/unifi-lookout` (or bind it behind the same `rpcd` wrapper).
3. The React SPA in `web/` requires **zero code changes** because `web/src/api/types.ts` defines the single strict contract.

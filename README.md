<div align="center">

<img src="web/public/openfi-icon.svg" width="84" height="84" alt="OpenFi logo" />

# OpenFi

**A modern, lightweight, enterprise-inspired web console and LuCI replacement for OpenWrt.**

*Built by [@vinaykrofficial](https://github.com/vinaykrofficial) · Designed for JIDU AX6000 (6101 / 6J01 / 6J11) and compatible with modern OpenWrt 23.05 / 24.10 / Snapshot routers.*

<p>
  <a href="https://vinaykrofficial.github.io/OpenFi/">
    <img src="https://img.shields.io/badge/Live_Demo-Launch-006eff?style=for-the-badge" alt="Launch Live Demo" />
  </a>
  <a href="https://github.com/vinaykrofficial/OpenFi/releases">
    <img src="https://img.shields.io/badge/Releases-Alpha-12b886?style=for-the-badge" alt="Releases" />
  </a>
  <a href="https://github.com/vinaykrofficial/OpenFi/actions">
    <img src="https://img.shields.io/badge/CI-GitHub_Actions-212327?style=for-the-badge&logo=github" alt="CI" />
  </a>
</p>

</div>

---

## Key Features

### Monitoring & Visualization
- **Unified Dashboard:** Live WAN & Wi-Fi throughput graphs (`5m`, `1h`, `24h`, `7d`, `30d`), Multi-WAN status, Wi-Fi health score, physical **RJ45 Port Manager** (gold pins, link & activity LEDs), CPU, Available/Total **RAM**, **USB / Extroot Storage**, **Swap RAM**, SoC temperature, and conntrack gauges.
- **Live Traffic Topology:** Animated dot-grid topology showing dual uplinks (**WAN** + **USB/WWAN failover**), split per-port columns (**`LAN 1`–`LAN 4`**, **`5 GHz`**, **`2.4 GHz`**), and traffic-scaled flow lines where heavier devices stand out visually.
- **3D Data Map:** Interactive draggable dotted globe showing domestic vs. international traffic, server operators 100-dot waffle chart, destination countries, and edge placement RTTs.
- **30-Day Insights & Logs:** Uptime summary, evening latency bar chart, outage log, 7×24 weekly activity heatmap, daily data usage, and filterable system/connectivity logs.

### Device & Wi-Fi Management
- **Client Devices:** Brand/device badges, live download & upload speeds, search & link filters, privacy IP/MAC redaction mode, and an inspector drawer with **atomic `fw4`/`nftables` internet blocking**, **per-device VPN routing** (`Direct` / `WireGuard` / `Tailscale`), **30s `.pcap` capture**, path trace, and 24h activity sparkline.
- **Wi-Fi Radios & Room Coverage Tester:** Dynamic discovery across both **Qualcomm (`ath11k`)** and **MediaTek (`mt76`)** drivers, channel utilization, noise floor, retries, and a 10-sample median room survey tool.
- **Live Connections Feed:** Real-time outbound TCP/UDP/QUIC flows with destination host, port, encryption status, and volume.

### DNS Protection & Filtering
- **adblock-lean-plus Console:** Full native tabs (**Overview**, **Statistics** with hourly stacked bars, upstream latency lines & query log, **Lists CRUD**, **Allowlist / Blocklist Rules CRUD**, **Settings**, and **Log**) wired to `luci.adblock-lean` RPC.
- **AdGuard Home Integration:** Service controls, 6 protection toggles, editable upstream DoH/DoT/Plain DNS config, filter subscriptions, custom rules, DNS rewrites, and one-click blocked services.

### Complete OpenWrt Settings (A–Z)
- **Network:** Full-depth **Interfaces** (IPv4/IPv6, MTU, RX/TX, Restart/Stop/Edit/Delete), **Devices / 802.1Q VLANs**, **Wireless Radios & SSIDs**, **DHCP & DNS** (General, Forwards, Static Leases, Hostnames, Filter, Advanced), **Firewall (`fw4`)** (Hardware/Software Flow Offloading, Zones, Port Forwards, Traffic Rules, NAT), **Static Routes**, and **SQM / QoS** (`CAKE` / `fq_codel`).
- **System:** **System & NTP** (including **Installed OpenWrt Theme selector + Apply**, **Light / Dark / AMOLED** mode, Language), **Admin & SSH** (Dropbear + SSH Keys), **Software (`opkg`/`apk`)** with separate **`Installed` / `Available` / `Updates`** tabs, **Startup (`procd`)**, **Scheduled Tasks (Cron)**, **Mount Points** (Global Settings, Mounted filesystems, UUID Mount Points & SWAP CRUD), **LED Config**, and **Backup / Flash / Reboot**.
- **Services & Advanced:** **VPN Tunnels** (WireGuard / Tailscale / OpenVPN), **Diagnostics** (Ping / Traceroute / Nslookup), and a **Raw UCI Editor** fallback.

### Polish & Security
- **OpenFi Login & Logout:** Branded login screen with ambient radial backdrop, password visibility toggle, and native `ubus call session login` authentication.
- **Typography & Themes:** **Google Sans Flex** with bundled offline `GoogleSans-Latin.woff2` fallback, crisp neutral **Light (default) / Dark / AMOLED** modes persisted in `localStorage`, and smooth 190ms tab transitions.

---

## Dual Backend Collectors

OpenFi decouples its frontend from the collector using a single shared `rpcd` JSON-RPC contract (`ARCHITECTURE.md`):

| Collector | Package | Best For |
| :--- | :--- | :--- |
| **`Lua / ucode`** *(Default)* | `openfi-lua-ucode-all.tar.gz` (`noarch`) | Universal compatibility across all modern OpenWrt architectures (`ARM`, `AArch64`, `MIPS`, `x86`) |
| **`Rust` (Native)** *(Optional)* | `openfi-collector-{aarch64,x86_64}-musl` | Zero-dependency static binary with ultra-low RAM/CPU footprint for JIDU AX6000 & x86 routers |

---

## Pros & Cons

### Pros
- **Ultra-lightweight Web UI:** Entire compiled SPA is **~109 kB gzipped** — loads fast even on embedded router flash and mobile browsers.
- **Self-contained & Local-First:** Zero cloud account required; works offline with bundled fonts and local `ubus`/`uci` APIs.
- **Modern + Full-Power:** Clean, responsive interface *without* hiding OpenWrt's advanced networking, firewall, mount points, or package controls.
- **Universal + High-Perf Option:** Ships with a universal `Lua/ucode` collector plus an optional zero-dependency `Rust` musl binary sharing the exact same API.
- **Automated Releases & Demo:** GitHub Actions cross-compiles release artifacts with `SHA256SUMS.txt`, and GitHub Pages hosts a live interactive preview.

### Cons (Current Alpha Limitations)
- **Alpha Stage:** Several advanced views still rely on mock data during local preview and need real-router end-to-end validation for every `ubus` edge case.
- **Legacy `fw3` / `iptables`:** Per-device blocking and VPN policy routing currently target `fw4` (`nftables`, OpenWrt 22.03+). Older OpenWrt builds need an `iptables` fallback.
- **Low-Spec Hardware:** While the UI fits easily on 16 MB flash devices, features like 30-day history, AdGuard Home, and large blocklists are best suited to higher-spec routers or USB/extroot storage.
- **Rust Multi-Arch Coverage:** Prebuilt Rust binaries currently target `aarch64-musl` and `x86_64-musl` (other architectures use the universal `Lua/ucode` collector).

---

## Repository Layout

```text
OpenFi/
├── .github/workflows/         # Release pipeline (Lua + Rust) & GitHub Pages live demo
├── ARCHITECTURE.md            # Hardware matrix & shared rpcd/ubus API contract
├── web/                       # React + TypeScript + Vite + Tailwind CSS SPA
├── backend/
│   ├── lua-ucode/             # Universal Lua/ucode collector, rpcd plugin & procd service
│   └── native/                # Zero-dependency Rust collector core (+ Go scaffold)
├── packaging/
│   ├── ipk/                   # OpenWrt 23.05 / 24.10 .ipk package definition
│   └── apk/                   # OpenWrt Snapshot / 25+ .apk package definition
└── scripts/
    └── build-web.ps1          # Build SPA & stage into backend/lua-ucode/www
```

---

## Quick Install on OpenWrt (SSH)

Universal **`Lua / ucode`** build (all modern OpenWrt devices — `apk` & `opkg`):

```sh
wget -qO- https://raw.githubusercontent.com/vinaykrofficial/OpenFi/main/install.sh | sh
```

Optional **`Rust` native collector** (`aarch64` JIDU 6101/6J01/6J11 & `x86_64`):

```sh
wget -qO- https://raw.githubusercontent.com/vinaykrofficial/OpenFi/main/install.sh | sh -s -- --rust
```

**Safe 5-Minute Try Mode** *(auto-removes itself & restores original UI after 5 min, with a live top-right countdown + `Keep` button)*:

```sh
wget -qO- https://raw.githubusercontent.com/vinaykrofficial/OpenFi/main/install.sh | sh -s -- --try
```

After install, open: **`http://<router-ip>/openfi/`**

---

## Local Development

```powershell
cd web
npm install
npm run dev
```

Open `http://localhost:5173/` — preview mode runs automatically with realistic demo data when no live OpenWrt `/ubus` endpoint is detected.

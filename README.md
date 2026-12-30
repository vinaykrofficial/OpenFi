# OpenFi (UniFi-LookOUT OpenWrt Alpha)

By **[@vinaykrofficial](https://github.com/vinaykrofficial)** · Repo: **[github.com/vinaykrofficial/OpenFi](https://github.com/vinaykrofficial/OpenFi)**

An authentic **UniFi-style LuCI replacement** for OpenWrt that unifies:

- **EasyWRT-Personal**: Interactive 3D Data Map globe, `adblock-lean-plus` (Overview / Statistics / Lists / Log), animated speed-scaled Topology, RJ45 port strip with gold pins & live LEDs, brand-identified Client Devices, Flux Traffic & SQM monitor, WireGuard & Tailscale cards, MultiWAN (`mwan3`), AirView spectrum view, and Light / Dark / AMOLED themes.
- **LOOKOUT-JIDU**: Auto-detection for **JIDU 6101, 6J01, and 6J11** (both **MediaTek `mt76`** and **Qualcomm `ath11k`**), dynamic Wi-Fi radio discovery (`iw dev`), 30-day local history, evening latency & outage insights, Room Coverage tester, client path trace, live connections feed, atomic `fw4`/`nftables` device blocking, `.pcap` capture, AdGuard Home full controls, privacy IP/MAC redaction, and Turso optional cloud log sync.
- **A–Z LuCI Settings**: Complete OpenWrt configuration in UniFi style — Network (Interfaces, Wireless, DHCP/DNS, Firewall/Zones/Port Forward, Static Routes, SQM, MultiWAN, Diagnostics), VPN (WireGuard, Tailscale, OpenVPN, Per-Device Policy Routing), System (Board, Admin/SSH, NTP, Cron, Startup, Software `opkg`/`apk`, Backup/Sysupgrade, Mounts, LEDs, Logs), plus a raw UCI config browser/editor fallback.

## Repository Layout

```text
UniFi-LookOUT-Openwrt-Alpha/
├── ARCHITECTURE.md            # Hardware matrix, API contract, collector specs
├── web/                       # React + TypeScript + Vite + Tailwind UniFi-style SPA
├── backend/
│   ├── lua-ucode/             # ACTIVE: Lightweight Lua/ucode collector, rpcd plugin & procd service
│   └── native/                # FUTURE: Side-by-side Go & Rust drop-in collector scaffolds
├── packaging/
│   ├── ipk/                   # OpenWrt 23.05 / 24.10 .ipk package definition
│   └── apk/                   # OpenWrt Snapshot / 25+ .apk package definition
└── scripts/
    └── build-web.ps1          # Build SPA & stage into backend/lua-ucode/www
```

## Quick Start (Local UI Preview)

The frontend uses a **Dual-Mode Adapter** (`web/src/api/client.ts`):
- On a local dev server (`npm run dev`), it automatically loads realistic **Mock Data** for JIDU AX6000 (switchable between MediaTek & Qualcomm profiles in the top bar) so you can design and test every screen with zero router dependency.
- When deployed on OpenWrt, it automatically talks to native `/ubus` JSON-RPC (`uci`, `network`, `wireless`, `system`, `file`, `luci-rpc`, and `unifi-lookout`).

```powershell
cd web
npm install
npm run dev
```

## Build & Stage for Router

```powershell
.\scripts\build-web.ps1
```

## Backend Collector Roadmap

- **Phase 1 (Active):** `backend/lua-ucode/` — zero extra binary bloat, native `ucode` + `lua` + `rpcd`.
- **Phase 2 (Drop-in Option):** `backend/native/go/` or `backend/native/rust/` — implements the exact same `ubus`/JSON contract documented in `ARCHITECTURE.md`.

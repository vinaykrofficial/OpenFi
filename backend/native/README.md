# Native Collector Backend (Phase 2 — Go / Rust Drop-in)

This directory stays side-by-side with `backend/lua-ucode/` so we can seamlessly switch the collector to a compiled **Go** or **Rust** binary without touching a single line of the React/TypeScript UI.

## Drop-in Contract Checklist
Any binary built from `go/` or `rust/` must implement the exact `rpcd` CLI protocol (`list` and `call <method>`) for the methods defined in `ARCHITECTURE.md`:
- `status`, `traffic`, `clients`, `client_action`, `radios`, `topology`, `connections`, `datamap`, `insights`, `adguard`, `adblock_lean`, `logs`.

## Swap Command on Router
Replace `/usr/libexec/rpcd/unifi-lookout` with the compiled binary (for `arm64`/`aarch64` JIDU MT798x/IPQ targets) and run `/etc/init.d/rpcd reload`.

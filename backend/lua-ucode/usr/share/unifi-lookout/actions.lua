-- UniFi-LookOUT Client Actions Module
-- Handles atomic fw4/nftables MAC blocking, per-device VPN policy routing (fwmark),
-- and persistent device name aliases under /etc/unifi-lookout/data/aliases.json.

local jsonc = require("luci.jsonc")
local nixio = require("nixio")

local DATA_DIR     = "/etc/unifi-lookout/data"
local ALIASES_FILE = DATA_DIR .. "/aliases.json"
local VPN_FILE     = DATA_DIR .. "/vpn_routes.json"

local M = {}

local function valid_mac(mac)
  if type(mac) ~= "string" then return false end
  return mac:match("^%x%x:%x%x:%x%x:%x%x:%x%x:%x%x$") ~= nil
end

local function load_json(path)
  local f = io.open(path, "r")
  if not f then return {} end
  local raw = f:read("*a") or ""
  f:close()
  return jsonc.parse(raw) or {}
end

local function save_json(path, tbl)
  os.execute("mkdir -p '" .. DATA_DIR .. "'")
  local tmp = path .. ".tmp"
  local f = io.open(tmp, "w")
  if not f then return false end
  f:write(jsonc.stringify(tbl))
  f:close()
  os.rename(tmp, path)
  return true
end

local function ensure_nft_tables()
  os.execute([[
nft list table inet unifi_lookout_block >/dev/null 2>&1 || {
  nft add table inet unifi_lookout_block
  nft add set inet unifi_lookout_block blocked_macs '{ type ether_addr; }'
  nft add chain inet unifi_lookout_block forward '{ type filter hook forward priority -10; policy accept; }'
  nft add rule inet unifi_lookout_block forward ether saddr @blocked_macs drop
}
nft list table inet unifi_lookout_vpn >/dev/null 2>&1 || {
  nft add table inet unifi_lookout_vpn
  nft add set inet unifi_lookout_vpn wg_macs '{ type ether_addr; }'
  nft add set inet unifi_lookout_vpn ts_macs '{ type ether_addr; }'
  nft add chain inet unifi_lookout_vpn prerouting '{ type filter hook prerouting priority -150; policy accept; }'
  nft add rule inet unifi_lookout_vpn prerouting ether saddr @wg_macs meta mark set 0x100
  nft add rule inet unifi_lookout_vpn prerouting ether saddr @ts_macs meta mark set 0x200
}
]])
end

function M.get_aliases()
  return load_json(ALIASES_FILE)
end

function M.get_vpn_routes()
  return load_json(VPN_FILE)
end

function M.block(mac)
  if not valid_mac(mac) then return { ok = false, error = "invalid_mac" } end
  ensure_nft_tables()
  os.execute("nft add element inet unifi_lookout_block blocked_macs '{ " .. mac:lower() .. " }' >/dev/null 2>&1")
  return { ok = true, action = "block", mac = mac:upper() }
end

function M.unblock(mac)
  if not valid_mac(mac) then return { ok = false, error = "invalid_mac" } end
  ensure_nft_tables()
  os.execute("nft delete element inet unifi_lookout_block blocked_macs '{ " .. mac:lower() .. " }' >/dev/null 2>&1")
  return { ok = true, action = "unblock", mac = mac:upper() }
end

function M.set_vpn_route(mac, route)
  if not valid_mac(mac) then return { ok = false, error = "invalid_mac" } end
  if route ~= "direct" and route ~= "wireguard" and route ~= "tailscale" then
    return { ok = false, error = "invalid_vpn_route" }
  end
  ensure_nft_tables()
  local m = mac:lower()
  -- Remove from both sets first
  os.execute("nft delete element inet unifi_lookout_vpn wg_macs '{ " .. m .. " }' >/dev/null 2>&1")
  os.execute("nft delete element inet unifi_lookout_vpn ts_macs '{ " .. m .. " }' >/dev/null 2>&1")
  if route == "wireguard" then
    os.execute("nft add element inet unifi_lookout_vpn wg_macs '{ " .. m .. " }' >/dev/null 2>&1")
  elseif route == "tailscale" then
    os.execute("nft add element inet unifi_lookout_vpn ts_macs '{ " .. m .. " }' >/dev/null 2>&1")
  end

  local routes = load_json(VPN_FILE)
  routes[m] = route
  save_json(VPN_FILE, routes)
  return { ok = true, action = "vpn_route", mac = mac:upper(), value = route }
end

function M.rename(mac, name)
  if not valid_mac(mac) then return { ok = false, error = "invalid_mac" } end
  if type(name) ~= "string" or name:gsub("%s+", "") == "" then
    return { ok = false, error = "invalid_name" }
  end
  local aliases = load_json(ALIASES_FILE)
  aliases[mac:lower()] = name:sub(1, 64)
  save_json(ALIASES_FILE, aliases)
  return { ok = true, action = "rename", mac = mac:upper(), value = aliases[mac:lower()] }
end

return M

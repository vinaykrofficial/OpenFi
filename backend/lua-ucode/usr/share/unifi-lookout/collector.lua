#!/usr/bin/env lua
-- UniFi-LookOUT Lua Collector Daemon (Phase 1 — JIDU 6101 / 6J01 / 6J11)
-- Generates atomic JSON snapshots in /tmp/unifi-lookout (RAM) for every rpcd endpoint:
--   state.json, traffic.json, clients.json, radios.json,
--   topology.json, connections.json, datamap.json, insights.json,
--   adguard.json, adblock_lean.json, logs.json
-- Periodically flushes history to /etc/unifi-lookout/data/ to protect router flash.

package.path = "/usr/share/unifi-lookout/?.lua;" .. package.path

local jsonc = require("luci.jsonc")
local nixio = require("nixio")
local actions = require("actions")
local integrations = require("integrations")

local RUNTIME_DIR  = "/tmp/unifi-lookout"
local DATA_DIR     = "/etc/unifi-lookout/data"
local PREV_NET_FILE = RUNTIME_DIR .. "/prev_net.json"
local PREV_CPU_FILE = RUNTIME_DIR .. "/prev_cpu.json"
local HISTORY_FILE  = DATA_DIR .. "/history.json"
local TRAFFIC_FILE  = DATA_DIR .. "/traffic_history.json"
local FLUSH_EVERY   = 60 -- ticks (5s * 60 = 5 minutes)

local function read_file(path)
  local f = io.open(path, "r")
  if not f then return "" end
  local data = f:read("*a") or ""
  f:close()
  return (data:gsub("%s+$", ""))
end

local function read_json(path)
  local raw = read_file(path)
  if raw == "" then return nil end
  return jsonc.parse(raw)
end

local function write_atomic(path, content)
  local dir = path:match("^(.*)/[^/]+$")
  if dir then os.execute("mkdir -p '" .. dir .. "'") end
  local tmp = path .. ".tmp"
  local f = io.open(tmp, "w")
  if not f then return false end
  f:write(content)
  f:close()
  os.rename(tmp, path)
  return true
end

local function read_cmd(cmd)
  local p = io.popen(cmd .. " 2>/dev/null")
  if not p then return "" end
  local out = p:read("*a") or ""
  p:close()
  return out
end

local function read_hw()
  local out = read_cmd("/usr/bin/ucode /usr/share/unifi-lookout/hw_detect.uc")
  return jsonc.parse(out) or {}
end

local function read_cpu_pct()
  local line = read_file("/proc/stat"):match("^([^\r\n]+)")
  if not line then return 0 end
  local nums = {}
  for n in line:gmatch("%d+") do table.insert(nums, tonumber(n) or 0) end
  if #nums < 4 then return 0 end
  local idle = (nums[4] or 0) + (nums[5] or 0)
  local total = 0
  for i = 1, math.min(8, #nums) do total = total + nums[i] end
  local prev = read_json(PREV_CPU_FILE)
  write_atomic(PREV_CPU_FILE, jsonc.stringify({ idle = idle, total = total }))
  if not prev or not prev.total or total <= prev.total then return 0 end
  local dt = total - prev.total
  local di = idle - (prev.idle or 0)
  local busy = math.max(0, dt - di)
  return math.floor((busy / dt) * 100 + 0.5)
end

local function read_mem()
  local raw = read_file("/proc/meminfo")
  local total = tonumber(raw:match("MemTotal:%s+(%d+)")) or 1
  local avail = tonumber(raw:match("MemAvailable:%s+(%d+)")) or total
  local used = math.max(0, total - avail)
  return {
    total_mb = math.floor(total / 1024),
    avail_mb = math.floor(avail / 1024),
    used_mb = math.floor(used / 1024),
    pct = math.floor((used / total) * 100 + 0.5),
  }
end

local function read_load_and_uptime()
  local load = read_file("/proc/loadavg")
  local l1, l5, l15 = load:match("([%d%.]+)%s+([%d%.]+)%s+([%d%.]+)")
  local up_raw = read_file("/proc/uptime")
  local up_sec = math.floor(tonumber(up_raw:match("([%d%.]+)")) or 0)
  return {
    load_avg = { tonumber(l1) or 0, tonumber(l5) or 0, tonumber(l15) or 0 },
    uptime_sec = up_sec,
  }
end

local function read_temp()
  for _, p in ipairs({
    "/sys/class/thermal/thermal_zone0/temp",
    "/sys/class/hwmon/hwmon0/temp1_input",
  }) do
    local v = tonumber(read_file(p))
    if v and v > 0 then
      return v > 1000 and math.floor(v / 1000) or math.floor(v)
    end
  end
  return 0
end

local function read_conntrack_counts()
  local used = tonumber(read_file("/proc/sys/net/netfilter/nf_conntrack_count")) or 0
  local max  = tonumber(read_file("/proc/sys/net/netfilter/nf_conntrack_max")) or 16384
  return { used = used, max = max }
end

local function read_netdev_bytes()
  local raw = read_file("/proc/net/dev")
  local out = {}
  for line in raw:gmatch("[^\r\n]+") do
    local iface, rest = line:match("^%s*([^:%s]+):%s*(.+)$")
    if iface and rest then
      local nums = {}
      for n in rest:gmatch("%d+") do table.insert(nums, tonumber(n) or 0) end
      if #nums >= 9 then
        out[iface] = { rx = nums[1], tx = nums[9] }
      end
    end
  end
  return out
end

local function compute_traffic_sample(radios, ct_used)
  local now = os.time()
  local cur = read_netdev_bytes()
  local prev = read_json(PREV_NET_FILE)
  local wan_if = read_cmd("uci -q get unifi-lookout.main.wan_if"):gsub("%s+$", "")
  if wan_if == "" then
    if cur["pppoe-wan"] then wan_if = "pppoe-wan"
    elseif cur["wan"] then wan_if = "wan"
    else wan_if = "eth0" end
  end

  local down_mbps, up_mbps, wifi_mbps = 0, 0, 0
  local port_rates = {}
  if prev and prev.ts and prev.devs and now > prev.ts then
    local dt = math.max(1, now - prev.ts)
    for iface, stats in pairs(cur) do
      if prev.devs[iface] then
        local drx = math.max(0, stats.rx - prev.devs[iface].rx)
        local dtx = math.max(0, stats.tx - prev.devs[iface].tx)
        port_rates[iface] = {
          rx_mbps = math.floor(((drx * 8) / (dt * 1e6)) * 10 + 0.5) / 10,
          tx_mbps = math.floor(((dtx * 8) / (dt * 1e6)) * 10 + 0.5) / 10,
        }
      end
    end
    if port_rates[wan_if] then
      down_mbps = port_rates[wan_if].rx_mbps
      up_mbps   = port_rates[wan_if].tx_mbps
    end
    local w_bytes = 0
    for _, r in ipairs(radios) do
      if cur[r.iface] and prev.devs[r.iface] then
        w_bytes = w_bytes + math.max(0, cur[r.iface].rx - prev.devs[r.iface].rx)
        w_bytes = w_bytes + math.max(0, cur[r.iface].tx - prev.devs[r.iface].tx)
      end
    end
    wifi_mbps = math.floor(((w_bytes * 8) / (dt * 1e6)) * 10 + 0.5) / 10
  end

  write_atomic(PREV_NET_FILE, jsonc.stringify({ ts = now, devs = cur }))
  return {
    ts = now,
    label = os.date("%H:%M:%S", now),
    downMbps = down_mbps,
    upMbps = up_mbps,
    wifiMbps = wifi_mbps,
    conns = ct_used,
  }, wan_if, port_rates
end

local function append_ring(list, item, max_len)
  table.insert(list, item)
  while #list > max_len do
    table.remove(list, 1)
  end
  return list
end

local function load_traffic_history()
  local traffic = read_json(RUNTIME_DIR .. "/traffic.json")
  if not traffic then
    -- Restore across reboots from flash-persisted history
    traffic = read_json(TRAFFIC_FILE)
  end
  if not traffic or type(traffic) ~= "table" then
    traffic = {}
  end
  for _, k in ipairs({ "5m", "1h", "24h", "7d", "30d" }) do
    if type(traffic[k]) ~= "table" then traffic[k] = {} end
  end
  return traffic
end

local function make_point(sample, label)
  return {
    ts = sample.ts,
    label = label,
    downMbps = sample.downMbps,
    upMbps = sample.upMbps,
    wifiMbps = sample.wifiMbps,
    conns = sample.conns,
  }
end

local function last_ts(list)
  if #list == 0 then return 0 end
  return tonumber(list[#list].ts) or 0
end

local function update_traffic_history(sample)
  local traffic = load_traffic_history()
  local now = sample.ts

  traffic["5m"] = append_ring(traffic["5m"], make_point(sample, os.date("%I:%M %p", now)), 60)

  if now - last_ts(traffic["1h"]) >= 120 then
    traffic["1h"] = append_ring(traffic["1h"], make_point(sample, os.date("%I:%M %p", now)), 30)
  end
  if now - last_ts(traffic["24h"]) >= 1800 then
    traffic["24h"] = append_ring(traffic["24h"], make_point(sample, os.date("%H:%M", now)), 48)
  end
  if now - last_ts(traffic["7d"]) >= 7200 then
    traffic["7d"] = append_ring(traffic["7d"], make_point(sample, os.date("%a %H:%M", now)), 84)
  end
  if now - last_ts(traffic["30d"]) >= 21600 then
    traffic["30d"] = append_ring(traffic["30d"], make_point(sample, os.date("%d %b", now)), 120)
  end

  write_atomic(RUNTIME_DIR .. "/traffic.json", jsonc.stringify(traffic))
  return traffic
end

local function read_radios(driver)
  local out = read_cmd("iw dev")
  local radios = {}
  local cur = nil
  for line in out:gmatch("[^\r\n]+") do
    local iface = line:match("^%s*Interface%s+(%S+)")
    if iface then
      if cur then table.insert(radios, cur) end
      cur = {
        id = iface,
        iface = iface,
        ssid = iface,
        band = "2.4 GHz",
        channel = 0,
        width_mhz = 20,
        tx_power_dbm = 0,
        driver = driver or "unknown",
        status = "active",
      }
    elseif cur then
      local ssid = line:match("^%s*ssid%s+(.+)$")
      if ssid then cur.ssid = ssid end
      local ch, mhz, width = line:match("^%s*channel%s+(%d+)%s+%((%d+)%s+MHz%),%s+width:%s+(%d+)")
      if ch then
        cur.channel = tonumber(ch) or 0
        cur.band = (tonumber(mhz) or 0) >= 5000 and "5 GHz" or "2.4 GHz"
        cur.width_mhz = tonumber(width) or 20
      end
      local txp = line:match("^%s*txpower%s+([%d%.]+)")
      if txp then cur.tx_power_dbm = math.floor(tonumber(txp) or 0) end
    end
  end
  if cur then table.insert(radios, cur) end
  return radios
end

local function read_dhcp_leases()
  local by_mac, by_ip = {}, {}
  local raw = read_file("/tmp/dhcp.leases")
  for line in raw:gmatch("[^\r\n]+") do
    local _, mac, ip, host = line:match("^(%d+)%s+(%S+)%s+(%S+)%s+(%S+)")
    if mac and ip then
      local name = (host and host ~= "*") and host or ip
      by_mac[mac:lower()] = { ip = ip, name = name }
      by_ip[ip] = name
    end
  end
  return by_mac, by_ip
end

local function read_clients(radios)
  local leases, _ = read_dhcp_leases()
  local aliases = actions.get_aliases()
  local vpn_routes = actions.get_vpn_routes()
  local blocked = {}
  local nft_out = read_cmd("nft list set inet unifi_lookout_block blocked_macs")
  for mac in nft_out:gmatch("(%x%x:%x%x:%x%x:%x%x:%x%x:%x%x)") do
    blocked[mac:lower()] = true
  end

  local clients_by_mac = {}
  for mac, info in pairs(leases) do
    clients_by_mac[mac] = {
      id = mac,
      mac = mac:upper(),
      ip = info.ip,
      name = aliases[mac] or info.name,
      online = false,
      connection = "Wired",
      port_or_ssid = "LAN",
      blocked = blocked[mac] or false,
      vpn_route = vpn_routes[mac] or "direct",
    }
  end

  for _, r in ipairs(radios) do
    local st_out = read_cmd("iw dev " .. r.iface .. " station dump")
    local mac = nil
    for line in st_out:gmatch("[^\r\n]+") do
      local m = line:match("^Station%s+(%S+)")
      if m then
        mac = m:lower()
        local entry = clients_by_mac[mac] or {
          id = mac,
          mac = mac:upper(),
          ip = "—",
          name = aliases[mac] or mac:upper(),
          blocked = blocked[mac] or false,
          vpn_route = vpn_routes[mac] or "direct",
        }
        entry.online = true
        entry.connection = r.band == "5 GHz" and "5GHz" or "2.4GHz"
        entry.port_or_ssid = r.ssid
        clients_by_mac[mac] = entry
      elseif mac then
        local sig = line:match("signal:%s+(-?%d+)")
        if sig then clients_by_mac[mac].signal_dbm = tonumber(sig) end
        local rx = line:match("rx bitrate:%s+([%d%.]+)")
        if rx then clients_by_mac[mac].phy_rate_mbps = math.floor(tonumber(rx) or 0) end
      end
    end
  end

  local arp = read_file("/proc/net/arp")
  for line in arp:gmatch("[^\r\n]+") do
    local ip, _, flags, mac = line:match("^(%d+%.%d+%.%d+%.%d+)%s+%S+%s+(%S+)%s+(%S+)")
    if ip and mac and flags ~= "0x0" and mac ~= "00:00:00:00:00:00" then
      local key = mac:lower()
      local entry = clients_by_mac[key]
      if entry then
        entry.online = true
        if entry.ip == "—" then entry.ip = ip end
      end
    end
  end

  -- Also check ip neigh (catches offloaded / IPv6 / bridge clients in Linux 6.x)
  local neigh = read_cmd("ip -4 neigh show")
  for line in neigh:gmatch("[^\r\n]+") do
    local ip = line:match("^(%d+%.%d+%.%d+%.%d+)")
    local mac = line:match("lladdr%s+(%x%x:%x%x:%x%x:%x%x:%x%x:%x%x)")
    local state = line:match("(%u+)%s*$") or ""
    if ip and mac and state ~= "FAILED" and state ~= "INCOMPLETE" then
      local key = mac:lower()
      local entry = clients_by_mac[key]
      if entry then
        entry.online = true
        if entry.ip == "—" then entry.ip = ip end
      end
    end
  end

  -- Map wired client MACs to exact physical LAN port via bridge fdb show
  local fdb_out = read_cmd("bridge fdb show")
  for line in fdb_out:gmatch("[^\r\n]+") do
    local mac = line:match("^(%x%x:%x%x:%x%x:%x%x:%x%x:%x%x)")
    local dev = line:match("%sdev%s+(%S+)")
    if mac and dev and dev:match("^lan%d+$") and not line:find("permanent") and not line:find("self") then
      local key = mac:lower()
      local entry = clients_by_mac[key]
      if entry and entry.connection == "Wired" then
        entry.port_or_ssid = dev:upper():gsub("^LAN(%d+)$", "LAN %1")
      end
    end
  end

  local list = {}
  for _, c in pairs(clients_by_mac) do table.insert(list, c) end
  return list
end

local function read_connections()
  local _, by_ip = read_dhcp_leases()
  local raw = read_file("/proc/net/nf_conntrack")
  local flows = {}
  local idx = 1
  for line in raw:gmatch("[^\r\n]+") do
    if idx > 80 then break end
    local proto = line:match("ipv[46]%s+%d+%s+(%a+)")
    local src = line:match("src=(%d+%.%d+%.%d+%.%d+)")
    local dst = line:match("dst=(%d+%.%d+%.%d+%.%d+)")
    local dport = tonumber(line:match("dport=(%d+)")) or 0
    local bytes = tonumber(line:match("bytes=(%d+)")) or 0
    if proto and src and dst and (src:match("^192%.168%.") or src:match("^10%.") or src:match("^172%.1[6-9]%.") ) then
      table.insert(flows, {
        id = "f" .. idx,
        time = os.date("%H:%M:%S"),
        client = by_ip[src] or src,
        clientIp = src,
        dstHost = dst,
        dstIp = dst,
        port = dport,
        proto = proto:upper(),
        kb = math.floor(bytes / 1024),
        encrypted = (dport == 443 or dport == 853),
      })
      idx = idx + 1
    end
  end
  return flows
end

local function read_recent_logs()
  local raw = read_cmd("logread -l 40")
  local items = {}
  local idx = 1
  for line in raw:gmatch("[^\r\n]+") do
    local lower = line:lower()
    local cat = "system"
    if lower:find("hostapd") or lower:find("wifi") then cat = "wifi"
    elseif lower:find("dnsmasq") or lower:find("dhcp") then cat = "dhcp"
    elseif lower:find("nft") or lower:find("firewall") then cat = "firewall"
    elseif lower:find("wireguard") or lower:find("tailscale") then cat = "vpn"
    end
    table.insert(items, {
      id = "l" .. idx,
      time = line:match("(%d%d:%d%d:%d%d)") or "",
      category = cat,
      severity = lower:find("error") and "error" or (lower:find("warn") and "warn" or "info"),
      source = cat,
      message = line,
    })
    idx = idx + 1
  end
  return items
end

local function build_datamap(flows)
  local by_dst = {}
  local total_kb = 0
  for _, f in ipairs(flows) do
    total_kb = total_kb + (f.kb or 0)
    by_dst[f.dstIp] = (by_dst[f.dstIp] or 0) + (f.kb or 0)
  end
  local top_dst = {}
  for ip, kb in pairs(by_dst) do
    table.insert(top_dst, { ip = ip, kb = kb })
  end
  table.sort(top_dst, function(a, b) return a.kb > b.kb end)
  local top20 = {}
  local limit = math.min(20, #top_dst)
  for i = 1, limit do
    top20[i] = top_dst[i]
  end
  return {
    ts = os.time(),
    geo_db_present = io.open(DATA_DIR .. "/geo.bin", "r") ~= nil,
    total_kb = total_kb,
    unique_destinations = #top_dst,
    top_destinations = top20,
  }
end

local function build_insights(traffic)
  local persisted = read_json(HISTORY_FILE) or { daily = {}, outages = {} }
  return {
    ts = os.time(),
    retention_dir = DATA_DIR,
    samples_5m = #(traffic["5m"] or {}),
    daily = persisted.daily or {},
    outages = persisted.outages or {},
  }
end

local tick = 0
local function collect_once()
  local hw = read_hw()
  local platform = hw.platform or {}
  local mem = read_mem()
  local lu = read_load_and_uptime()
  local ct = read_conntrack_counts()
  local radios = read_radios(platform.wireless_driver)
  local clients = read_clients(radios)
  local sample, wan_if, port_rates = compute_traffic_sample(radios, ct.used)
  local ports = hw.ports or {}
  for _, p in ipairs(ports) do
    local r = port_rates[p.id] or (p.id == "wan" and port_rates[wan_if]) or nil
    if r then
      p.rx_mbps = r.rx_mbps
      p.tx_mbps = r.tx_mbps
    else
      p.rx_mbps = 0
      p.tx_mbps = 0
    end
  end
  local traffic = update_traffic_history(sample)
  local flows = read_connections()
  local logs = read_recent_logs()
  local ag = integrations.adguard_status()
  local abl = integrations.adblock_lean_status()
  local datamap = build_datamap(flows)
  local insights = build_insights(traffic)

  local snapshot = {
    ts = os.time(),
    collector = "lua-ucode",
    platform = platform,
    wan_if = wan_if,
    ports = ports,
    health = {
      cpu_pct = read_cpu_pct(),
      ram_pct = mem.pct,
      ram_used_mb = mem.used_mb,
      ram_avail_mb = mem.avail_mb,
      ram_total_mb = mem.total_mb,
      temp_c = read_temp(),
      conntrack_used = ct.used,
      conntrack_max = ct.max,
      uptime_sec = lu.uptime_sec,
      load_avg = lu.load_avg,
    },
    throughput = {
      down_mbps = sample.downMbps,
      up_mbps = sample.upMbps,
      wifi_mbps = sample.wifiMbps,
    },
  }

  local topology = {
    ts = os.time(),
    gateway = platform,
    ports = ports,
    radios = radios,
    clients = clients,
  }

  write_atomic(RUNTIME_DIR .. "/state.json", jsonc.stringify(snapshot))
  write_atomic(RUNTIME_DIR .. "/radios.json", jsonc.stringify({ ts = os.time(), radios = radios }))
  write_atomic(RUNTIME_DIR .. "/clients.json", jsonc.stringify({ ts = os.time(), clients = clients }))
  write_atomic(RUNTIME_DIR .. "/connections.json", jsonc.stringify({ ts = os.time(), connections = flows }))
  write_atomic(RUNTIME_DIR .. "/topology.json", jsonc.stringify(topology))
  write_atomic(RUNTIME_DIR .. "/datamap.json", jsonc.stringify(datamap))
  write_atomic(RUNTIME_DIR .. "/insights.json", jsonc.stringify(insights))
  write_atomic(RUNTIME_DIR .. "/adguard.json", jsonc.stringify(ag))
  write_atomic(RUNTIME_DIR .. "/adblock_lean.json", jsonc.stringify(abl))
  write_atomic(RUNTIME_DIR .. "/logs.json", jsonc.stringify({ ts = os.time(), logs = logs }))

  tick = tick + 1
  if tick % FLUSH_EVERY == 0 then
    write_atomic(HISTORY_FILE, jsonc.stringify({ ts = os.time(), daily = insights.daily, outages = insights.outages }))
    write_atomic(TRAFFIC_FILE, jsonc.stringify(traffic))
  end
end

local mode = arg[1]
if mode == "--daemon" then
  while true do
    collect_once()
    nixio.nanosleep(5, 0)
  end
else
  collect_once()
end

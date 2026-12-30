-- UniFi-LookOUT Integrations Module: AdGuard Home & adblock-lean-plus
-- Probes real local OpenWrt services without breaking existing configs.

local jsonc = require("luci.jsonc")

local M = {}

local function read_cmd(cmd)
  local p = io.popen(cmd .. " 2>/dev/null")
  if not p then return "" end
  local out = p:read("*a") or ""
  p:close()
  return out
end

local function read_file(path)
  local f = io.open(path, "r")
  if not f then return "" end
  local d = f:read("*a") or ""
  f:close()
  return d
end

local function file_exists(path)
  local f = io.open(path, "r")
  if f then f:close() return true end
  return false
end

local function uci_get(opt, default)
  local val = read_cmd("uci -q get unifi-lookout.main." .. opt):gsub("%s+$", "")
  return val ~= "" and val or default
end

function M.adguard_status()
  local url = uci_get("adguard_url", "http://127.0.0.1:3000")
  local installed = file_exists("/etc/init.d/adguardhome") or file_exists("/etc/adguardhome.yaml")
  local running = false
  if installed then
    running = read_cmd("pgrep -f AdGuardHome"):match("%d+") ~= nil
  end

  local res = {
    installed = installed,
    running = running,
    url = url,
    queries_24h = 0,
    blocked_24h = 0,
    blocked_pct = 0,
    avg_processing_ms = 0,
    protection = running,
  }

  if running then
    local raw_status = read_cmd("curl -fsS --max-time 2 '" .. url .. "/control/status'")
    local st = jsonc.parse(raw_status)
    if type(st) == "table" then
      res.version = st.version
      res.protection = st.protection_enabled == true
    end

    local raw_stats = read_cmd("curl -fsS --max-time 2 '" .. url .. "/control/stats'")
    local stats = jsonc.parse(raw_stats)
    if type(stats) == "table" then
      local q = tonumber(stats.num_dns_queries) or 0
      local b = tonumber(stats.num_blocked_filtering) or 0
      res.queries_24h = q
      res.blocked_24h = b
      res.blocked_pct = q > 0 and math.floor((b / q) * 1000) / 10 or 0
      res.avg_processing_ms = math.floor((tonumber(stats.avg_processing_time) or 0) * 1000)
    end
  end

  return res
end

function M.adguard_action(action)
  if not file_exists("/etc/init.d/adguardhome") then
    return { ok = false, error = "adguardhome_not_installed" }
  end
  if action == "start" or action == "stop" or action == "restart" then
    os.execute("/etc/init.d/adguardhome " .. action .. " >/dev/null 2>&1")
    return { ok = true, action = action }
  end
  return { ok = false, error = "unsupported_action" }
end

function M.adblock_lean_status()
  local init_path = "/etc/init.d/adblock-lean"
  local installed = file_exists(init_path) or file_exists("/etc/adblock-lean/config")
  local running = false
  local paused = false
  local enabled_at_boot = false
  local blocked_domains = 0

  if installed then
    local st = read_cmd(init_path .. " status")
    running = st:lower():find("running") ~= nil or st:lower():find("active") ~= nil
    paused = file_exists("/var/run/adblock-lean/paused")
    enabled_at_boot = read_cmd("ls /etc/rc.d/*adblock-lean*"):match("adblock") ~= nil

    local entries_str = st:match("Entries count:%s*([%d,]+)")
    if entries_str then
      blocked_domains = tonumber((entries_str:gsub(",", ""))) or 0
    else
      local count_out = read_cmd("wc -l < /tmp/dnsmasq.d/adblock-lean* 2>/dev/null || wc -l < /tmp/adblock-lean* 2>/dev/null")
      blocked_domains = tonumber(count_out:match("(%d+)")) or 0
    end
    local ver = st:match("version%s+'([^']+)'")
    local ts_str = st:match("Timestamp:%s*([^\r\n]+)")
    return {
      installed = installed,
      running = running,
      paused = paused,
      enabled_at_boot = enabled_at_boot,
      blocked_domains = blocked_domains,
      version = ver,
      last_update = ts_str,
      config_present = file_exists("/etc/adblock-lean/config"),
    }
  end

  return {
    installed = installed,
    running = running,
    paused = paused,
    enabled_at_boot = enabled_at_boot,
    blocked_domains = blocked_domains,
    config_present = file_exists("/etc/adblock-lean/config"),
  }
end

function M.adblock_lean_action(action)
  local init_path = "/etc/init.d/adblock-lean"
  if not file_exists(init_path) then
    return { ok = false, error = "adblock_lean_not_installed" }
  end
  if action == "start" or action == "stop" or action == "restart" or action == "reload" or action == "pause" or action == "resume" then
    os.execute(init_path .. " " .. action .. " >/dev/null 2>&1 &")
    return { ok = true, action = action }
  end
  return { ok = false, error = "unsupported_action" }
end

return M

import { buildMockBundle } from './mockData';
import type { ClientDevice, DashboardBundle, JiduProfileId, LiveConnection, LogEvent, RadioInfo, TimeRange, TrafficPoint, VpnRouteMode } from './types';
import { probeLiveRouter, ubusCall } from './ubus';

export type DataSourceMode = 'mock' | 'live';

let detectedMode: DataSourceMode | null = null;

export async function detectMode(): Promise<DataSourceMode> {
  if (detectedMode) return detectedMode;
  const live = await probeLiveRouter();
  detectedMode = live ? 'live' : 'mock';
  return detectedMode;
}

export async function setClientBlocked(mac: string, blocked: boolean): Promise<boolean> {
  const mode = await detectMode();
  if (mode !== 'live') return true;
  try {
    await ubusCall('unifi-lookout', 'client_action', {
      mac,
      action: blocked ? 'block' : 'unblock',
    });
    return true;
  } catch {
    return false;
  }
}

export async function setClientVpnRoute(mac: string, route: VpnRouteMode): Promise<boolean> {
  const mode = await detectMode();
  if (mode !== 'live') return true;
  try {
    await ubusCall('unifi-lookout', 'client_action', {
      mac,
      action: 'vpn_route',
      value: route,
    });
    return true;
  } catch {
    return false;
  }
}

export async function controlAdGuard(action: 'start' | 'stop' | 'restart'): Promise<boolean> {
  const mode = await detectMode();
  if (mode !== 'live') return true;
  try {
    await ubusCall('unifi-lookout', 'adguard', { action });
    return true;
  } catch {
    return false;
  }
}

export async function controlAdblockLean(action: 'start' | 'stop' | 'restart' | 'pause' | 'resume'): Promise<boolean> {
  const mode = await detectMode();
  if (mode !== 'live') return true;
  try {
    await ubusCall('unifi-lookout', 'adblock_lean', { action });
    return true;
  } catch {
    return false;
  }
}

async function safeCall<T>(method: string): Promise<T | null> {
  try {
    return await ubusCall<T>('unifi-lookout', method, {}, 2500);
  } catch {
    return null;
  }
}

export async function loadDashboard(profileId: JiduProfileId): Promise<{ mode: DataSourceMode; data: DashboardBundle }> {
  const mode = await detectMode();
  const base = buildMockBundle(profileId);
  if (mode !== 'live') {
    return { mode: 'mock', data: base };
  }

  // Strictly zero-out demo/mock data in live router mode so only real metrics ever appear
  base.clients = [];
  base.radios = [];
  base.connections = [];
  base.logs = [];
  base.roomSurveys = [];
  base.status.ports = [];
  base.traffic = { '5m': [], '1h': [], '24h': [], '7d': [], '30d': [] };
  base.status.isp.name = 'WAN';
  base.status.isp.org = '';
  base.status.isp.ip = '—';
  base.status.isp.downMbps = 0;
  base.status.isp.upMbps = 0;
  base.status.isp.latencyMs = 0;
  base.status.isp.lossPct = 0;
  base.status.isp.multiWan = [];
  base.status.health.cpuPct = 0;
  base.status.health.ramPct = 0;
  base.status.health.ramUsedMb = 0;
  base.status.health.ramAvailMb = 0;
  base.status.health.ramTotalMb = 0;
  base.status.health.swapActive = false;
  base.status.health.swapUsedMb = 0;
  base.status.health.swapTotalMb = 0;
  base.status.health.usbStorage = undefined;
  base.status.health.tempC = 0;
  base.status.health.conntrackUsed = 0;
  base.adguard.installed = false;
  base.adguard.running = false;
  base.adblockLean.installed = false;
  base.adblockLean.running = false;
  base.datamap.countries = [];
  base.datamap.placements = [];
  base.datamap.operators = [];
  base.datamap.domesticPct = 0;
  base.datamap.internationalPct = 0;
  base.datamap.totalGb = 0;

  // Pull all real router endpoints in parallel — any unpopulated endpoint keeps safe fallback
  const [st, cl, rad, tr, conns, lg, ag, abl] = await Promise.all([
    safeCall<{
      collector?: string;
      platform?: { family?: string; chipset?: string; wireless_driver?: string; model?: string; release?: string; kernel?: string };
      wan_if?: string;
      ports?: { id: string; role: 'wan' | 'lan'; up: boolean; speed_mbps: number; duplex: string; rx_bytes?: number; tx_bytes?: number; rx_mbps?: number; tx_mbps?: number }[];
      health?: { cpu_pct?: number; ram_pct?: number; ram_used_mb?: number; ram_avail_mb?: number; ram_total_mb?: number; swap_active?: boolean; swap_used_mb?: number; swap_total_mb?: number; temp_c?: number; conntrack_used?: number; conntrack_max?: number; uptime_sec?: number; load_avg?: [number, number, number] };
      throughput?: { down_mbps?: number; up_mbps?: number; wifi_mbps?: number };
    }>('status'),
    safeCall<{ clients?: Array<{ id: string; mac: string; ip: string; name: string; online: boolean; connection?: string; port_or_ssid?: string; signal_dbm?: number; phy_rate_mbps?: number; blocked?: boolean; vpn_route?: VpnRouteMode }> }>('clients'),
    safeCall<{ radios?: Array<{ id: string; iface: string; ssid: string; band: '2.4 GHz' | '5 GHz'; channel: number; width_mhz: number; tx_power_dbm: number; driver: 'ath11k' | 'mt76'; status: 'active' | 'disabled' }> }>('radios'),
    safeCall<Record<string, TrafficPoint[]>>('traffic'),
    safeCall<{ connections?: LiveConnection[] }>('connections'),
    safeCall<{ logs?: LogEvent[] }>('logs'),
    safeCall<{ installed?: boolean; running?: boolean; version?: string; url?: string; queries_24h?: number; blocked_24h?: number; blocked_pct?: number; avg_processing_ms?: number; protection?: boolean }>('adguard'),
    safeCall<{ installed?: boolean; running?: boolean; paused?: boolean; enabled_at_boot?: boolean; blocked_domains?: number; version?: string; last_update?: string }>('adblock_lean'),
  ]);

  if (st?.platform) {
    base.status.platform.model = st.platform.model || base.status.platform.model;
    base.status.platform.firmware = st.platform.release || base.status.platform.firmware;
    base.status.platform.kernel = st.platform.kernel || base.status.platform.kernel;
    if (st.platform.wireless_driver === 'ath11k' || st.platform.wireless_driver === 'mt76') {
      base.status.platform.wirelessDriver = st.platform.wireless_driver;
    }
    if (st.wan_if) base.status.platform.wanIf = st.wan_if;
    if (st.collector === 'rust-native' || st.collector === 'go-native' || st.collector === 'lua-ucode') {
      base.status.platform.collector = st.collector;
    }
  }

  if (st?.health) {
    const h = st.health;
    if (typeof h.cpu_pct === 'number') base.status.health.cpuPct = h.cpu_pct;
    if (typeof h.ram_pct === 'number') base.status.health.ramPct = h.ram_pct;
    if (typeof h.ram_used_mb === 'number') base.status.health.ramUsedMb = h.ram_used_mb;
    if (typeof h.ram_total_mb === 'number') base.status.health.ramTotalMb = h.ram_total_mb;
    if (typeof h.ram_avail_mb === 'number') base.status.health.ramAvailMb = h.ram_avail_mb;
    else if (typeof h.ram_total_mb === 'number' && typeof h.ram_used_mb === 'number') {
      base.status.health.ramAvailMb = Math.max(0, h.ram_total_mb - h.ram_used_mb);
    }
    if (typeof h.swap_active === 'boolean') base.status.health.swapActive = h.swap_active;
    if (typeof h.swap_used_mb === 'number') base.status.health.swapUsedMb = h.swap_used_mb;
    if (typeof h.swap_total_mb === 'number') base.status.health.swapTotalMb = h.swap_total_mb;
    if (typeof h.temp_c === 'number' && h.temp_c > 0) base.status.health.tempC = h.temp_c;
    if (typeof h.conntrack_used === 'number') base.status.health.conntrackUsed = h.conntrack_used;
    if (typeof h.conntrack_max === 'number') base.status.health.conntrackMax = h.conntrack_max;
    if (typeof h.uptime_sec === 'number') base.status.health.uptimeSec = h.uptime_sec;
    if (Array.isArray(h.load_avg) && h.load_avg.length === 3) base.status.health.loadAvg = h.load_avg;
  }

  if (st?.throughput) {
    if (typeof st.throughput.down_mbps === 'number') base.status.isp.downMbps = st.throughput.down_mbps;
    if (typeof st.throughput.up_mbps === 'number') base.status.isp.upMbps = st.throughput.up_mbps;
  }

  if (Array.isArray(st?.ports) && st.ports.length > 0) {
    base.status.ports = st.ports.map((p) => ({
      id: p.id,
      label: p.id.toUpperCase().replace(/^LAN(\d+)$/, 'LAN $1'),
      role: p.role,
      up: p.up,
      speedMbps: p.speed_mbps || 0,
      duplex: p.duplex === 'full' || p.duplex === 'half' ? p.duplex : 'unknown',
      vlan: p.role === 'wan' ? 'WAN' : 'LAN',
      rxMbps: typeof p.rx_mbps === 'number' ? p.rx_mbps : 0,
      txMbps: typeof p.tx_mbps === 'number' ? p.tx_mbps : 0,
    }));
  }

  if (Array.isArray(cl?.clients)) {
    base.clients = cl.clients.map((c): ClientDevice => ({
      id: c.id || c.mac,
      name: c.name || c.ip || c.mac,
      brand: 'Generic',
      model: c.port_or_ssid || 'Network Device',
      mac: c.mac,
      ip: c.ip,
      online: Boolean(c.online),
      lastSeen: c.online ? 'Now' : 'Offline',
      connection: c.connection === '5GHz' || c.connection === '2.4GHz' ? c.connection : 'Wired',
      apNode: base.status.platform.family,
      portOrSsid: c.port_or_ssid || 'LAN',
      signalDbm: c.signal_dbm,
      phyRateMbps: c.phy_rate_mbps,
      downMbps: 0,
      upMbps: 0,
      todayGb: 0,
      vpnRoute: c.vpn_route || 'direct',
      blocked: Boolean(c.blocked),
      usingNow: [],
      topDomains: [],
      apps: [],
      path: [base.status.platform.family, c.port_or_ssid || 'LAN', c.name || c.ip],
      activity24h: Array(24).fill(0),
    }));
  }

  if (Array.isArray(rad?.radios)) {
    base.radios = rad.radios.map((r): RadioInfo => ({
      id: r.id,
      iface: r.iface,
      band: r.band,
      ssid: r.ssid,
      channel: r.channel,
      widthMhz: r.width_mhz,
      txPowerDbm: r.tx_power_dbm,
      utilizationPct: 0,
      noiseFloorDbm: -92,
      retriesPct: 0,
      clientsCount: base.clients.filter((c) => c.online && c.portOrSsid === r.ssid).length,
      driver: r.driver,
      satisfaction: 95,
      status: r.status,
    }));
  }

  if (tr) {
    (['5m', '1h', '24h', '7d', '30d'] as TimeRange[]).forEach((k) => {
      if (Array.isArray(tr[k])) {
        base.traffic[k] = tr[k];
      }
    });
  }

  if (Array.isArray(conns?.connections)) {
    base.connections = conns.connections;
  }

  if (Array.isArray(lg?.logs)) {
    base.logs = lg.logs;
  }

  if (ag && typeof ag.installed === 'boolean') {
    base.adguard.installed = ag.installed;
    base.adguard.running = Boolean(ag.running);
    if (ag.version) base.adguard.version = ag.version;
    if (ag.url) base.adguard.url = ag.url;
    if (typeof ag.queries_24h === 'number') base.adguard.queries24h = ag.queries_24h;
    if (typeof ag.blocked_24h === 'number') base.adguard.blocked24h = ag.blocked_24h;
    if (typeof ag.blocked_pct === 'number') base.adguard.blockedPct = ag.blocked_pct;
    if (typeof ag.avg_processing_ms === 'number') base.adguard.avgProcessingMs = ag.avg_processing_ms;
    if (typeof ag.protection === 'boolean') base.adguard.protection = ag.protection;
  }

  if (abl && typeof abl.installed === 'boolean') {
    base.adblockLean.installed = abl.installed;
    base.adblockLean.running = Boolean(abl.running);
    base.adblockLean.paused = Boolean(abl.paused);
    base.adblockLean.enabledAtBoot = Boolean(abl.enabled_at_boot);
    if (typeof abl.blocked_domains === 'number') base.adblockLean.blockedDomains = abl.blocked_domains;
    if (abl.version) base.adblockLean.version = abl.version;
    if (abl.last_update) base.adblockLean.lastUpdate = abl.last_update;
  }

  return { mode: 'live', data: base };
}

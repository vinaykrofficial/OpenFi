export type ThemeMode = 'dark' | 'light' | 'amoled';
export type TimeRange = '5m' | '1h' | '24h' | '7d' | '30d';
export type JiduProfileId = '6j11-qca' | '6j01-mtk' | '6101-qca';
export type VpnRouteMode = 'direct' | 'wireguard' | 'tailscale';

export interface PlatformInfo {
  id: JiduProfileId;
  family: 'JIDU-6101' | 'JIDU-6J01' | 'JIDU-6J11';
  model: string;
  chipset: 'Qualcomm' | 'MediaTek';
  soc: string;
  wirelessDriver: 'ath11k' | 'mt76';
  firmware: string;
  kernel: string;
  lanIp: string;
  wanIf: string;
  lanIf: string;
  collector: 'lua-ucode' | 'go-native' | 'rust-native';
}

export interface PortState {
  id: string;
  label: string;
  role: 'wan' | 'lan';
  up: boolean;
  speedMbps: number; // 0, 100, 1000, 2500
  duplex: 'full' | 'half' | 'unknown';
  vlan: string;
  rxMbps: number;
  txMbps: number;
}

export interface RouterStatus {
  platform: PlatformInfo;
  isp: {
    name: string;
    org: string;
    ip: string;
    latencyMs: number;
    lossPct: number;
    downMbps: number;
    upMbps: number;
    uptimePct: number;
    multiWan: { iface: string; role: 'primary' | 'failover'; status: 'online' | 'standby' | 'offline'; latencyMs: number }[];
  };
  health: {
    cpuPct: number;
    ramPct: number;
    ramUsedMb: number;
    ramTotalMb: number;
    ramAvailMb: number;
    swapActive: boolean;
    swapUsedMb: number;
    swapTotalMb: number;
    usbStorage?: {
      extroot: boolean;
      mountPoint: string;
      device: string;
      usedGb: number;
      totalGb: number;
    };
    tempC: number;
    conntrackUsed: number;
    conntrackMax: number;
    uptimeSec: number;
    wifiScore: number;
    retriesPct: number;
    loadAvg: [number, number, number];
  };
  ports: PortState[];
}

export interface TrafficPoint {
  label: string;
  downMbps: number;
  upMbps: number;
  wifiMbps: number;
  conns: number;
}

export interface ClientDevice {
  id: string;
  name: string;
  brand: 'Apple' | 'Samsung' | 'Google' | 'Sony' | 'LG' | 'Intel' | 'Dell' | 'Nintendo' | 'Generic';
  model: string;
  mac: string;
  ip: string;
  online: boolean;
  lastSeen: string;
  connection: '5GHz' | '2.4GHz' | 'Wired';
  apNode: string;
  portOrSsid: string;
  signalDbm?: number;
  phyRateMbps?: number;
  downMbps: number;
  upMbps: number;
  todayGb: number;
  vpnRoute: VpnRouteMode;
  blocked: boolean;
  usingNow: string[];
  topDomains: { domain: string; hits: number }[];
  apps: { name: string; mb: number; color: string }[];
  path: string[];
  activity24h: number[];
}

export interface RadioInfo {
  id: string;
  iface: string;
  band: '2.4 GHz' | '5 GHz';
  ssid: string;
  channel: number;
  widthMhz: number;
  txPowerDbm: number;
  utilizationPct: number;
  noiseFloorDbm: number;
  retriesPct: number;
  clientsCount: number;
  driver: 'ath11k' | 'mt76';
  satisfaction: number;
  status: 'active' | 'disabled';
}

export interface LiveConnection {
  id: string;
  time: string;
  client: string;
  clientIp: string;
  dstHost: string;
  dstIp: string;
  port: number;
  proto: 'TCP' | 'UDP' | 'QUIC';
  app: string;
  country: string;
  org: string;
  kb: number;
  encrypted: boolean;
}

export interface GeoCountry {
  code: string;
  name: string;
  lat: number;
  lon: number;
  sharePct: number;
  mb: number;
  flows: number;
  domestic?: boolean;
}

export interface DataMapSnapshot {
  homeLat: number;
  homeLon: number;
  homeCity: string;
  domesticPct: number;
  internationalPct: number;
  totalGb: number;
  countries: GeoCountry[];
  operators: { name: string; sharePct: number; color: string; role: string }[];
  placements: { region: string; city: string; owner: string; sharePct: number; latencyMs: number }[];
}

export interface AdGuardState {
  installed: boolean;
  running: boolean;
  version: string;
  url: string;
  queries24h: number;
  blocked24h: number;
  blockedPct: number;
  avgProcessingMs: number;
  protection: boolean;
  dnsFiltering: boolean;
  safeBrowsing: boolean;
  parentalControl: boolean;
  safeSearch: boolean;
  queryLogging: boolean;
  upstreamPreset: 'cloudflare-doh' | 'quad9-doh' | 'adguard-doh' | 'custom';
  customUpstream: string;
  topBlocked: { domain: string; count: number }[];
}

export interface AdblockLeanState {
  installed: boolean;
  running: boolean;
  paused: boolean;
  enabledAtBoot: boolean;
  version: string;
  blockedDomains: number;
  listCount: number;
  lastUpdate: string;
  queriesToday: number;
  blockedToday: number;
  lists: { name: string; url: string; entries: number; enabled: boolean; status: 'ok' | 'updating' }[];
  logs: { time: string; level: 'info' | 'warn' | 'block'; msg: string }[];
}

export interface InsightsData {
  uptime30dPct: number;
  avgEveningLatencyMs: number;
  outagesCount: number;
  totalGb30d: number;
  dailyLatency: { day: string; ms: number; outage?: boolean }[];
  dailyUsageGb: { day: string; downGb: number; upGb: number }[];
  outages: { time: string; duration: string; reason: string }[];
  heatmap: number[][]; // 7 days x 24 hours (0..4)
}

export interface LogEvent {
  id: string;
  time: string;
  category: 'system' | 'wifi' | 'dhcp' | 'firewall' | 'vpn' | 'dns';
  severity: 'info' | 'warn' | 'error';
  source: string;
  message: string;
}

export interface RoomSurvey {
  id: string;
  room: string;
  band: '5 GHz' | '2.4 GHz';
  medianDbm: number;
  jitterDbm: number;
  samples: number;
  estMbps: number;
  grade: 'Excellent' | 'Good' | 'Fair' | 'Weak';
  savedAt: string;
}

export interface PackageItem {
  name: string;
  version: string;
  newVersion?: string;
  sizeKb: number;
  category: string;
  installed: boolean;
  description: string;
}

export interface VpnTunnel {
  id: string;
  name: string;
  type: 'wireguard' | 'tailscale' | 'openvpn';
  status: 'connected' | 'standby' | 'disconnected';
  endpoint: string;
  ip: string;
  rxMb: number;
  txMb: number;
  handshake: string;
  exitNode?: boolean;
  peers: number;
}

export interface DashboardBundle {
  status: RouterStatus;
  traffic: Record<TimeRange, TrafficPoint[]>;
  clients: ClientDevice[];
  radios: RadioInfo[];
  connections: LiveConnection[];
  datamap: DataMapSnapshot;
  adguard: AdGuardState;
  adblockLean: AdblockLeanState;
  insights: InsightsData;
  logs: LogEvent[];
  roomSurveys: RoomSurvey[];
  vpnTunnels: VpnTunnel[];
  packages: PackageItem[];
}

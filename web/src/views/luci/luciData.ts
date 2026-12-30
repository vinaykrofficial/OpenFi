// Initial editable state mirroring every standard OpenWrt LuCI section (Create / Edit / Delete / Save).

export interface LuciInterface {
  id: string;
  name: string;
  proto: 'static' | 'dhcp' | 'pppoe' | 'wireguard' | 'dhcpv6';
  device: string;
  ipaddr: string;
  netmask: string;
  gateway: string;
  dns: string;
  enabled: boolean;
}

export interface LuciDevice {
  id: string;
  name: string;
  type: 'bridge' | 'vlan8021q' | 'veth';
  ports: string;
  vlanId?: string;
  mtu: string;
}

export interface LuciSsid {
  id: string;
  radio: 'radio0 (2.4G)' | 'radio1 (5G)';
  ssid: string;
  mode: 'ap' | 'sta' | 'mesh';
  encryption: 'sae-mixed' | 'psk2' | 'sae' | 'none';
  key: string;
  network: string;
  channel: string;
  width: string;
  txpower: string;
  hidden: boolean;
  isolate: boolean;
  enabled: boolean;
}

export interface LuciStaticLease {
  id: string;
  name: string;
  mac: string;
  ip: string;
  leasetime: string;
}

export interface LuciHostname {
  id: string;
  domain: string;
  ip: string;
}

export interface LuciFirewallZone {
  id: string;
  name: string;
  network: string;
  input: 'ACCEPT' | 'REJECT' | 'DROP';
  output: 'ACCEPT' | 'REJECT' | 'DROP';
  forward: 'ACCEPT' | 'REJECT' | 'DROP';
  masq: boolean;
}

export interface LuciPortForward {
  id: string;
  name: string;
  proto: 'tcp' | 'udp' | 'tcp udp';
  srcPort: string;
  destIp: string;
  destPort: string;
  enabled: boolean;
}

export interface LuciFirewallRule {
  id: string;
  name: string;
  src: string;
  dest: string;
  proto: string;
  destPort: string;
  target: 'ACCEPT' | 'REJECT' | 'DROP';
  enabled: boolean;
}

export interface LuciRoute {
  id: string;
  interface: string;
  target: string;
  netmask: string;
  gateway: string;
  metric: string;
}

export interface LuciSqm {
  id: string;
  name: string;
  iface: string;
  downloadKbps: string;
  uploadKbps: string;
  qdisc: 'cake' | 'fq_codel';
  script: string;
  enabled: boolean;
}

export interface LuciCronJob {
  id: string;
  schedule: string;
  command: string;
  enabled: boolean;
}

export interface LuciInitService {
  id: string;
  name: string;
  priority: number;
  running: boolean;
  enabledAtBoot: boolean;
  description: string;
}

export interface LuciMount {
  id: string;
  device: string;
  target: string;
  fstype: string;
  options: string;
  enabled: boolean;
}

export interface LuciLed {
  id: string;
  name: string;
  sysfs: string;
  trigger: 'netdev' | 'default-on' | 'heartbeat' | 'none' | 'timer';
  dev: string;
}

export interface LuciState {
  system: {
    hostname: string;
    timezone: string;
    ntpServers: string;
    logBufferKb: string;
    logRemote: string;
    conloglevel: string;
  };
  admin: {
    sshPort: string;
    sshInterface: string;
    passwordAuth: boolean;
    rootPasswordAuth: boolean;
    sshKeys: { id: string; label: string; key: string }[];
  };
  dhcpGeneral: {
    domain: string;
    start: string;
    limit: string;
    leasetime: string;
    rebindProtection: boolean;
    dnsForwards: string;
  };
  firewallGeneral: {
    synFlood: boolean;
    flowOffloading: 'none' | 'software' | 'hardware';
    input: 'ACCEPT' | 'REJECT' | 'DROP';
    forward: 'ACCEPT' | 'REJECT' | 'DROP';
  };
  interfaces: LuciInterface[];
  devices: LuciDevice[];
  ssids: LuciSsid[];
  leases: LuciStaticLease[];
  hostnames: LuciHostname[];
  zones: LuciFirewallZone[];
  forwards: LuciPortForward[];
  rules: LuciFirewallRule[];
  routes: LuciRoute[];
  sqm: LuciSqm[];
  crons: LuciCronJob[];
  services: LuciInitService[];
  mounts: LuciMount[];
  leds: LuciLed[];
  rawUci: Record<string, string>;
}

export const INITIAL_LUCI_STATE: LuciState = {
  system: {
    hostname: 'Jidu-AX6000',
    timezone: 'IST-5:30',
    ntpServers: '0.openwrt.pool.ntp.org, 1.openwrt.pool.ntp.org',
    logBufferKb: '128',
    logRemote: '',
    conloglevel: '7',
  },
  admin: {
    sshPort: '22',
    sshInterface: 'lan',
    passwordAuth: true,
    rootPasswordAuth: true,
    sshKeys: [
      { id: 'k1', label: 'Vinay MacBook Pro', key: 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIMockKey... vinay@mbp' },
    ],
  },
  dhcpGeneral: {
    domain: 'lan',
    start: '100',
    limit: '150',
    leasetime: '12h',
    rebindProtection: true,
    dnsForwards: '127.0.0.1#5353',
  },
  firewallGeneral: {
    synFlood: true,
    flowOffloading: 'hardware',
    input: 'REJECT',
    forward: 'REJECT',
  },
  interfaces: [
    { id: 'i1', name: 'wan', proto: 'pppoe', device: 'wan', ipaddr: '103.82.144.218', netmask: '255.255.255.255', gateway: 'Auto', dns: 'Auto', enabled: true },
    { id: 'i2', name: 'lan', proto: 'static', device: 'br-lan', ipaddr: '192.168.2.1', netmask: '255.255.255.0', gateway: '', dns: '127.0.0.1', enabled: true },
    { id: 'i3', name: 'iot', proto: 'static', device: 'br-lan.20', ipaddr: '192.168.20.1', netmask: '255.255.255.0', gateway: '', dns: '192.168.20.1', enabled: true },
    { id: 'i4', name: 'wg0', proto: 'wireguard', device: 'wg0', ipaddr: '10.8.0.2', netmask: '255.255.255.0', gateway: '', dns: '1.1.1.1', enabled: true },
  ],
  devices: [
    { id: 'd1', name: 'br-lan', type: 'bridge', ports: 'lan1 lan2 lan3 lan4', mtu: '1500' },
    { id: 'd2', name: 'br-lan.20', type: 'vlan8021q', ports: 'lan3', vlanId: '20', mtu: '1500' },
  ],
  ssids: [
    { id: 'w1', radio: 'radio1 (5G)', ssid: 'Jidu-5G-AX', mode: 'ap', encryption: 'sae-mixed', key: '••••••••••', network: 'lan', channel: '36', width: 'HE160', txpower: '23', hidden: false, isolate: false, enabled: true },
    { id: 'w2', radio: 'radio0 (2.4G)', ssid: 'Jidu-IoT-2.4G', mode: 'ap', encryption: 'psk2', key: '••••••••••', network: 'iot', channel: '6', width: 'HE40', txpower: '20', hidden: false, isolate: true, enabled: true },
  ],
  leases: [
    { id: 'l1', name: 'Workstation-PC', mac: '04:D9:F5:88:12:CA', ip: '192.168.2.20', leasetime: 'infinite' },
    { id: 'l2', name: 'Living-Room-OLED', mac: 'CC:2D:83:41:7B:E2', ip: '192.168.2.45', leasetime: 'infinite' },
    { id: 'l3', name: 'Vinay-MBP', mac: 'A4:83:E7:2F:91:04', ip: '192.168.2.104', leasetime: '24h' },
  ],
  hostnames: [
    { id: 'h1', domain: 'router.lan', ip: '192.168.2.1' },
    { id: 'h2', domain: 'adguard.lan', ip: '192.168.2.1' },
  ],
  zones: [
    { id: 'z1', name: 'lan', network: 'lan wg0', input: 'ACCEPT', output: 'ACCEPT', forward: 'ACCEPT', masq: false },
    { id: 'z2', name: 'wan', network: 'wan wan6', input: 'REJECT', output: 'ACCEPT', forward: 'REJECT', masq: true },
    { id: 'z3', name: 'iot', network: 'iot', input: 'REJECT', output: 'ACCEPT', forward: 'ACCEPT', masq: false },
  ],
  forwards: [
    { id: 'pf1', name: 'WireGuard Server', proto: 'udp', srcPort: '51820', destIp: '192.168.2.1', destPort: '51820', enabled: true },
    { id: 'pf2', name: 'PS5 Remote Play', proto: 'udp', srcPort: '8572', destIp: '192.168.2.62', destPort: '8572', enabled: false },
  ],
  rules: [
    { id: 'r1', name: 'Allow-DHCP-Renew', src: 'wan', dest: '', proto: 'udp', destPort: '68', target: 'ACCEPT', enabled: true },
    { id: 'r2', name: 'Block-IoT-to-LAN', src: 'iot', dest: 'lan', proto: 'all', destPort: '', target: 'REJECT', enabled: true },
  ],
  routes: [
    { id: 'rt1', interface: 'wg0', target: '10.8.0.0', netmask: '255.255.255.0', gateway: '0.0.0.0', metric: '10' },
  ],
  sqm: [
    { id: 'sq1', name: 'WAN CAKE', iface: 'pppoe-wan', downloadKbps: '285000', uploadKbps: '260000', qdisc: 'cake', script: 'piece_of_cake.qos', enabled: true },
  ],
  crons: [
    { id: 'c1', schedule: '15 4 * * *', command: '/etc/init.d/adblock-lean reload', enabled: true },
    { id: 'c2', schedule: '0 3 * * 0', command: 'sysupgrade -b /etc/unifi-lookout/weekly.tar.gz', enabled: false },
  ],
  services: [
    { id: 's1', name: 'dnsmasq', priority: 19, running: true, enabledAtBoot: true, description: 'DHCP & DNS forwarder' },
    { id: 's2', name: 'firewall', priority: 19, running: true, enabledAtBoot: true, description: 'OpenWrt fw4 (nftables)' },
    { id: 's3', name: 'uhttpd', priority: 50, running: true, enabledAtBoot: true, description: 'Web UI HTTP/HTTPS server' },
    { id: 's4', name: 'dropbear', priority: 19, running: true, enabledAtBoot: true, description: 'SSH server' },
    { id: 's5', name: 'adguardhome', priority: 90, running: true, enabledAtBoot: true, description: 'AdGuard Home DNS' },
    { id: 's6', name: 'adblock-lean', priority: 92, running: true, enabledAtBoot: true, description: 'adblock-lean-plus' },
    { id: 's7', name: 'unifi-lookout', priority: 95, running: true, enabledAtBoot: true, description: 'Lua/ucode collector daemon' },
    { id: 's8', name: 'tailscale', priority: 85, running: true, enabledAtBoot: true, description: 'Tailscale mesh VPN' },
  ],
  mounts: [
    { id: 'm1', device: '/dev/sda1', target: '/mnt/usb', fstype: 'ext4', options: 'rw,noatime', enabled: true },
  ],
  leds: [
    { id: 'ld1', name: 'WAN Link', sysfs: 'green:wan', trigger: 'netdev', dev: 'wan' },
    { id: 'ld2', name: 'Status', sysfs: 'blue:status', trigger: 'heartbeat', dev: '' },
  ],
  rawUci: {
    'unifi-lookout': `config unifi_lookout 'main'\n\toption enabled '1'\n\toption collector_backend 'lua-ucode'\n\toption wan_if 'pppoe-wan'\n\toption lan_if 'br-lan'\n\toption home_cc 'IN'\n\toption history_days '30'\n\toption adguard_url 'http://192.168.2.1:3000'`,
    network: `config interface 'lan'\n\toption device 'br-lan'\n\toption proto 'static'\n\toption ipaddr '192.168.2.1'\n\toption netmask '255.255.255.0'`,
    dhcp: `config dnsmasq\n\toption domain 'lan'\n\toption local '/lan/'\n\toption rebind_protection '1'\n\tlist server '127.0.0.1#5353'`,
    firewall: `config defaults\n\toption syn_flood '1'\n\toption input 'REJECT'\n\toption output 'ACCEPT'\n\toption forward 'REJECT'\n\toption flow_offloading '1'\n\toption flow_offloading_hw '1'`,
    wireless: `config wifi-iface 'default_radio1'\n\toption device 'radio1'\n\toption network 'lan'\n\toption mode 'ap'\n\toption ssid 'Jidu-5G-AX'\n\toption encryption 'sae-mixed'`,
    system: `config system\n\toption hostname 'Jidu-AX6000'\n\toption timezone 'IST-5:30'\n\toption zonename 'Asia/Kolkata'`,
  },
};

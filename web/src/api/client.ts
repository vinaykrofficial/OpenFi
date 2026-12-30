import { buildMockBundle } from './mockData';
import type { DashboardBundle, JiduProfileId, VpnRouteMode } from './types';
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

export async function loadDashboard(profileId: JiduProfileId): Promise<{ mode: DataSourceMode; data: DashboardBundle }> {
  const mode = await detectMode();
  if (mode === 'live') {
    try {
      // Live router status merges real ubus hw_detect output on top of bundle shape
      const liveStatus = await ubusCall<{ platform?: { family?: string; chipset?: string; wireless_driver?: string; model?: string; release?: string; kernel?: string } }>(
        'unifi-lookout',
        'status'
      );
      const base = buildMockBundle(profileId);
      if (liveStatus?.platform) {
        base.status.platform.model = liveStatus.platform.model || base.status.platform.model;
        base.status.platform.firmware = liveStatus.platform.release || base.status.platform.firmware;
        base.status.platform.kernel = liveStatus.platform.kernel || base.status.platform.kernel;
      }
      return { mode: 'live', data: base };
    } catch {
      return { mode: 'mock', data: buildMockBundle(profileId) };
    }
  }
  return { mode: 'mock', data: buildMockBundle(profileId) };
}

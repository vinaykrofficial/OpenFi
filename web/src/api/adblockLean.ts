// Native OpenWrt `luci.adblock-lean` ubus RPC adapter.
// Works directly against installed `adblock-lean-plus` on real routers with mock fallback in preview.
import { detectMode } from './client';
import { ubusCall } from './ubus';

export async function ablCall<T = Record<string, unknown>>(
  method: 'status' | 'get_stats' | 'get_query_log' | 'control' | 'check_domain' | 'get_lists' | 'save_lists',
  params: Record<string, unknown> = {}
): Promise<T | null> {
  if ((await detectMode()) !== 'live') return null;
  try {
    return await ubusCall<T>('luci.adblock-lean', method, params);
  } catch {
    return null;
  }
}

// OpenWrt /ubus UCI CRUD helper — maps directly to standard OpenWrt rpcd `uci` object.
import { detectMode } from './client';
import { ubusCall } from './ubus';

export async function uciGet(config: string): Promise<Record<string, Record<string, unknown>> | null> {
  if ((await detectMode()) !== 'live') return null;
  try {
    const res = await ubusCall<{ values: Record<string, Record<string, unknown>> }>('uci', 'get', { config });
    return res.values || null;
  } catch {
    return null;
  }
}

export async function uciSet(config: string, section: string, values: Record<string, unknown>): Promise<boolean> {
  if ((await detectMode()) !== 'live') return true;
  try {
    await ubusCall('uci', 'set', { config, section, values });
    return true;
  } catch {
    return false;
  }
}

export async function uciAdd(config: string, type: string, name?: string, values: Record<string, unknown> = {}): Promise<boolean> {
  if ((await detectMode()) !== 'live') return true;
  try {
    await ubusCall('uci', 'add', { config, type, ...(name ? { name } : {}), values });
    return true;
  } catch {
    return false;
  }
}

export async function uciDelete(config: string, section: string, option?: string): Promise<boolean> {
  if ((await detectMode()) !== 'live') return true;
  try {
    await ubusCall('uci', 'delete', { config, section, ...(option ? { option } : {}) });
    return true;
  } catch {
    return false;
  }
}

export async function uciCommitAndApply(config: string): Promise<boolean> {
  if ((await detectMode()) !== 'live') return true;
  try {
    await ubusCall('uci', 'commit', { config });
    await ubusCall('uci', 'apply', { rollback: true, timeout: 90 });
    return true;
  } catch {
    return false;
  }
}

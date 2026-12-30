// OpenWrt /ubus UCI CRUD helper — maps directly to standard OpenWrt rpcd `uci` object.
import { detectMode } from './client';
import { ubusCall } from './ubus';

export type UciValues = Record<string, Record<string, unknown>>;

export async function uciGet(config: string): Promise<UciValues | null> {
  if ((await detectMode()) !== 'live') return null;
  try {
    const res = await ubusCall<{ values: UciValues }>('uci', 'get', { config });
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

export async function uciAdd(
  config: string,
  type: string,
  name?: string,
  values: Record<string, unknown> = {}
): Promise<string | null> {
  if ((await detectMode()) !== 'live') return name || `cfg-${Date.now()}`;
  try {
    const res = await ubusCall<{ section?: string }>('uci', 'add', {
      config,
      type,
      ...(name ? { name } : {}),
      values,
    });
    return res.section || name || null;
  } catch {
    return null;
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

export async function uciRevert(config: string): Promise<boolean> {
  if ((await detectMode()) !== 'live') return true;
  try {
    await ubusCall('uci', 'revert', { config });
    return true;
  } catch {
    return false;
  }
}

export async function uciCommitAndApply(config: string): Promise<boolean> {
  if ((await detectMode()) !== 'live') return true;
  try {
    await ubusCall('uci', 'commit', { config });
    // Apply immediately without leaving an unconfirmed rollback timer that reverts changes.
    await ubusCall('uci', 'apply', { rollback: false, timeout: 60 });
    return true;
  } catch {
    try {
      // Fallback for rpcd versions requiring confirm after rollback apply
      await ubusCall('uci', 'apply', { rollback: true, timeout: 90 });
      await ubusCall('uci', 'confirm', {});
      return true;
    } catch {
      return false;
    }
  }
}

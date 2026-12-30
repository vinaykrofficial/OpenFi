// OpenWrt /ubus JSON-RPC 2.0 client for live router deployment.
const SESSION_KEY = 'openfi_ubus_session';
let rpcId = 1;
let sessionToken = (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(SESSION_KEY)) || '00000000000000000000000000000000';

export function getUbusSession(): string {
  return sessionToken;
}

export function hasRealUbusSession(): boolean {
  return Boolean(sessionToken && sessionToken !== '00000000000000000000000000000000');
}

export function setUbusSession(token: string) {
  sessionToken = token || '00000000000000000000000000000000';
  if (typeof sessionStorage !== 'undefined') {
    if (hasRealUbusSession()) {
      sessionStorage.setItem(SESSION_KEY, sessionToken);
    } else {
      sessionStorage.removeItem(SESSION_KEY);
    }
  }
}

export async function ubusCall<T = unknown>(
  object: string,
  method: string,
  params: Record<string, unknown> = {},
  timeoutMs = 3500
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch('/ubus', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: rpcId++,
        method: 'call',
        params: [sessionToken, object, method, params],
      }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data.error) throw new Error(data.error.message || 'ubus error');
    const result = data.result;
    if (!Array.isArray(result) || result[0] !== 0) {
      throw new Error(`ubus status ${result?.[0] ?? 'unknown'}`);
    }
    return result[1] as T;
  } finally {
    clearTimeout(timer);
  }
}

/** Detects whether we are served by a real OpenWrt router with /ubus.
 *  ANY valid JSON-RPC response from /ubus (even access denied) proves we are on a real router! */
export async function probeLiveRouter(): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1200);
  try {
    const res = await fetch('/ubus', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: rpcId++,
        method: 'call',
        params: [sessionToken, 'system', 'board', {}],
      }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    return Boolean(data && data.jsonrpc === '2.0' && ('result' in data || 'error' in data));
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

// Minimal OpenWrt /ubus JSON-RPC 2.0 client for live router deployment.
let rpcId = 1;
let sessionToken = '00000000000000000000000000000000';

export function setUbusSession(token: string) {
  sessionToken = token || '00000000000000000000000000000000';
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

export async function probeLiveRouter(): Promise<boolean> {
  try {
    const res = await ubusCall<Record<string, unknown>>('unifi-lookout', 'status', {}, 900);
    return Boolean(res && typeof res === 'object');
  } catch {
    return false;
  }
}

/**
 * Basic-auth check for /metrics. Runtime-agnostic (Web APIs only) so both the proxy and the page can use it.
 * The username is ignored; the password is compared in constant time via SHA-256 digests.
 */
export type AuthResult = "ok" | "unauthorized" | "disabled";

const digest = async (s: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));

function decodeBasic(header: string | null): string | null {
  const m = /^Basic ([A-Za-z0-9+/=]+)$/.exec(header ?? "");
  if (!m) return null;
  try {
    const decoded = new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0)));
    const colon = decoded.indexOf(":");
    return colon === -1 ? null : decoded.slice(colon + 1);
  } catch {
    return null;
  }
}

export async function checkMetricsAuth(authorization: string | null, password: string | undefined): Promise<AuthResult> {
  if (!password) return "disabled";
  const supplied = decodeBasic(authorization);
  if (supplied === null) return "unauthorized";
  const [a, b] = await Promise.all([digest(supplied), digest(password)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0 ? "ok" : "unauthorized";
}

export const METRICS_REALM = 'Basic realm="Eowon metrics", charset="UTF-8"';

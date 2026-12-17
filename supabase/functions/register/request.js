// Only trust a single address supplied by a proxy which overwrites both headers.
// A direct client has no access to the shared server-side credential.
export function clientAddress(headers, secret) {
  if (!secret || secret.length < 32 || headers.get("x-jawl-proxy-key") !== secret) return "unknown";
  const address = headers.get("x-jawl-client-ip") ?? "";
  if (!/^[a-f0-9:.]{2,45}$/i.test(address)) return "unknown";
  try {
    return new URL("http://" + (address.includes(":") ? "[" + address + "]" : address)).hostname.replace(/[\[\]]/g, "");
  } catch {
    return "unknown";
  }
}

export async function readBody(req) {
  const reader = req.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let size = 0, body = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 8192) {
      await reader.cancel();
      return null;
    }
    body += decoder.decode(value, { stream: true });
  }
  const data = JSON.parse(body + decoder.decode());
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  return data;
}

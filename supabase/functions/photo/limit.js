import { clientAddress } from "../register/request.js";

// Each gallery page shows 24 photos, so 240 a minute covers normal browsing.
// Signed-out visitors share one bucket unless a trusted proxy supplies an address.
export function photoLimit(headers, proxyKey) {
  const user = subject(headers.get("authorization"));
  if (user) return { k: "photo:user:" + user, max: 240, secs: 60 };
  const ip = clientAddress(headers, proxyKey);
  return ip === "unknown"
    ? { k: "photo:guest", max: 600, secs: 60 }
    : { k: "photo:ip:" + ip, max: 240, secs: 60 };
}

// Reads the account ID without checking the signature. Use only after PostgREST
// has accepted the same token. The public anonymous key has no subject.
function subject(authorization) {
  try {
    const part = /^Bearer [^.]+\.([^.]+)\.[^.]+$/i.exec(authorization ?? "")[1];
    const { sub } = JSON.parse(
      atob(part.replaceAll("-", "+").replaceAll("_", "/")),
    );
    return /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(sub) ? sub : null;
  } catch {
    return null;
  }
}

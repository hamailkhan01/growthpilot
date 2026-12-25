import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

export class UrlError extends Error {
  constructor(public code: "invalid_url" | "blocked_url" | "unreachable", message: string) {
    super(message);
  }
}

export type Resolver = (host: string) => Promise<string[]>;
export const dnsResolver: Resolver = async (host) => (await lookup(host, { all: true })).map((a) => a.address);

/** Turns what a user typed ("mystore.com", "https://shop.example/x") into a clean http(s) URL. */
export function normalizeUrl(input: string): URL {
  let raw = input.trim();
  if (!raw) throw new UrlError("invalid_url", "Enter your store's web address.");
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) raw = `https://${raw}`;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new UrlError("invalid_url", "That doesn't look like a web address.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new UrlError("invalid_url", "Only http and https addresses can be audited.");
  if (url.username || url.password) throw new UrlError("invalid_url", "Addresses with a username or password aren't allowed.");
  if (!url.hostname.includes(".") && !isIP(url.hostname) && url.hostname !== "localhost") throw new UrlError("invalid_url", "Include the full domain, for example mystore.com.");
  url.hash = "";
  return url;
}

function ipv4Private(ip: string): boolean {
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19))
  );
}

/** True for loopback, private, link-local, multicast and other non-public addresses (v4, v6 and v4-mapped v6). */
export function isPrivateIp(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) return ipv4Private(ip);
  if (v === 6) {
    const s = ip.toLowerCase();
    const mapped = s.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return ipv4Private(mapped[1]);
    return s === "::" || s === "::1" || s.startsWith("fc") || s.startsWith("fd") || s.startsWith("fe8") || s.startsWith("fe9") || s.startsWith("fea") || s.startsWith("feb") || s.startsWith("ff");
  }
  return true;
}

/** Hosts allowed despite being private, e.g. a local test server. Set GROWTHPILOT_ALLOW_HOSTS=localhost. */
const allowList = (env: Record<string, string | undefined>) =>
  (env.GROWTHPILOT_ALLOW_HOSTS ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);

/**
 * Server-side request forgery guard: the reader fetches addresses typed by strangers, so every URL
 * (including each redirect) must resolve only to public IPs on the standard web ports.
 */
export async function assertPublicUrl(url: URL, resolve: Resolver = dnsResolver, env: Record<string, string | undefined> = process.env): Promise<void> {
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (allowList(env).includes(host)) return;
  if (url.port && url.port !== "80" && url.port !== "443") throw new UrlError("blocked_url", "Only standard web ports (80 and 443) can be audited.");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) throw new UrlError("blocked_url", "Private and local addresses can't be audited.");
  let ips: string[];
  if (isIP(host)) ips = [host];
  else {
    try {
      ips = await resolve(host);
    } catch {
      throw new UrlError("unreachable", `Couldn't find ${host}. Check the address is spelled correctly.`);
    }
  }
  if (!ips.length) throw new UrlError("unreachable", `Couldn't find ${host}.`);
  if (ips.some(isPrivateIp)) throw new UrlError("blocked_url", "Private and local addresses can't be audited.");
}

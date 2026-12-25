import { describe, expect, it } from "vitest";
import { assertPublicUrl, isPrivateIp, normalizeUrl, UrlError } from "@/lib/reader/url-guard";

const pub = async () => ["93.184.215.14"];

describe("normalizeUrl", () => {
  it("adds https and strips the hash", () => {
    expect(normalizeUrl("mystore.com/shop#top").toString()).toBe("https://mystore.com/shop");
    expect(normalizeUrl("  http://Shop.example  ").hostname).toBe("shop.example");
  });
  it.each(["", "ftp://x.com", "javascript:alert(1)", "https://user:pw@x.com", "mystore", "http://"])("rejects %j", (u) => {
    expect(() => normalizeUrl(u)).toThrow(UrlError);
  });
});

describe("isPrivateIp", () => {
  it.each(["127.0.0.1", "10.1.2.3", "172.16.0.9", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:10.0.0.1"])("%s is private", (ip) => expect(isPrivateIp(ip)).toBe(true));
  it.each(["93.184.215.14", "8.8.8.8", "172.32.0.1", "2606:4700::6810:84e5", "::ffff:8.8.8.8"])("%s is public", (ip) => expect(isPrivateIp(ip)).toBe(false));
});

describe("assertPublicUrl", () => {
  it("allows a public host", async () => {
    await expect(assertPublicUrl(new URL("https://shop.example"), pub, {})).resolves.toBeUndefined();
  });
  it("blocks hosts that resolve to private addresses (DNS rebinding)", async () => {
    await expect(assertPublicUrl(new URL("https://evil.example"), async () => ["93.184.215.14", "10.0.0.5"], {})).rejects.toMatchObject({ code: "blocked_url" });
  });
  it("blocks the cloud metadata address, localhost and odd ports", async () => {
    await expect(assertPublicUrl(new URL("http://169.254.169.254/latest/meta-data"), pub, {})).rejects.toMatchObject({ code: "blocked_url" });
    await expect(assertPublicUrl(new URL("http://localhost"), pub, {})).rejects.toMatchObject({ code: "blocked_url" });
    await expect(assertPublicUrl(new URL("http://printer.local"), pub, {})).rejects.toMatchObject({ code: "blocked_url" });
    await expect(assertPublicUrl(new URL("https://shop.example:8443"), pub, {})).rejects.toMatchObject({ code: "blocked_url" });
    await expect(assertPublicUrl(new URL("http://[::1]/"), pub, {})).rejects.toMatchObject({ code: "blocked_url" });
  });
  it("reports hosts that don't resolve", async () => {
    await expect(assertPublicUrl(new URL("https://nope.example"), async () => Promise.reject(new Error("ENOTFOUND")), {})).rejects.toMatchObject({ code: "unreachable" });
  });
  it("honours the explicit allow-list for local test servers", async () => {
    await expect(assertPublicUrl(new URL("http://localhost:3901"), pub, { GROWTHPILOT_ALLOW_HOSTS: "localhost" })).resolves.toBeUndefined();
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";

import nextConfig from "../next.config";

async function headersFor(path: string) {
  const rules = (await nextConfig.headers?.()) ?? [];
  const rule = rules.find(({ source }) => source === "/:path*");
  expect(rule, `no header rule covers ${path}`).toBeDefined();
  return new Map(rule!.headers.map(({ key, value }) => [key, value]));
}

function directives(policy: string) {
  return new Map(
    policy.split(";").map((directive) => {
      const [name, ...sources] = directive.trim().split(/\s+/);
      return [name!, sources];
    }),
  );
}

afterEach(() => vi.unstubAllEnvs());

describe("security headers", () => {
  it("apply the protective headers to every route", async () => {
    const headers = await headersFor("/workout");
    expect(headers.get("X-Frame-Options")).toBe("DENY");
    expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(headers.get("Permissions-Policy")).toBe(
      "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
    );
  });

  it("keep the Origin header on same-origin Server Action requests", async () => {
    // "no-referrer" makes browsers send "Origin: null" on POST, which the origin check rejects.
    expect((await headersFor("/workout")).get("Referrer-Policy")).toBe("same-origin");
  });

  it("restrict the production policy to the application origin", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const policy = directives((await headersFor("/workout")).get("Content-Security-Policy")!);
    expect(policy.get("default-src")).toEqual(["'self'"]);
    expect(policy.get("script-src")).toEqual(["'self'", "'unsafe-inline'"]);
    expect(policy.get("style-src")).toEqual(["'self'", "'unsafe-inline'"]);
    expect(policy.get("font-src")).toEqual(["'self'"]);
    expect(policy.get("connect-src")).toEqual(["'self'"]);
    expect(policy.get("object-src")).toEqual(["'none'"]);
    expect(policy.get("base-uri")).toEqual(["'self'"]);
    expect(policy.get("form-action")).toEqual(["'self'"]);
    expect(policy.get("frame-ancestors")).toEqual(["'none'"]);
  });

  it("allow eval only in development, for React debugging", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const policy = directives((await headersFor("/workout")).get("Content-Security-Policy")!);
    expect(policy.get("script-src")).toEqual(["'self'", "'unsafe-inline'", "'unsafe-eval'"]);
  });
});

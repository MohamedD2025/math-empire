import { describe, expect, it } from "vitest";

import { withSecurityHeaders } from "@/lib/security-headers";

describe("response security headers", () => {
  it("adds browser protections while preserving the response body and status", async () => {
    const response = withSecurityHeaders(
      new Response("Math Empire", {
        status: 200,
        headers: { "content-type": "text/plain; charset=utf-8" },
      }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    expect(await response.text()).toBe("Math Empire");
    expect(response.headers.get("strict-transport-security")).toBe("max-age=31536000");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("x-frame-options")).toBe("DENY");
    expect(response.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(response.headers.get("x-permitted-cross-domain-policies")).toBe("none");
  });

  it("blocks framing and plugins while preserving microphone access for voice input", () => {
    const response = withSecurityHeaders(new Response(null, { status: 204 }));

    expect(response.headers.get("content-security-policy")).toBe(
      "base-uri 'self'; object-src 'none'; frame-ancestors 'none'",
    );
    expect(response.headers.get("permissions-policy")).toBe(
      "camera=(), microphone=(self), geolocation=()",
    );
  });

  it("preserves existing application headers", () => {
    const response = withSecurityHeaders(
      new Response("ok", {
        headers: { "cache-control": "private, no-store", "x-app-version": "stable" },
      }),
    );

    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("x-app-version")).toBe("stable");
  });
});

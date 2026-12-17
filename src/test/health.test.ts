import { describe, expect, it } from "vitest";
import { createHealthResponse } from "@/lib/health";

describe("application health response", () => {
  it("returns a minimal successful liveness response", async () => {
    const response = createHealthResponse();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(response.headers.get("cache-control")).toBe("no-store, max-age=0");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    await expect(response.json()).resolves.toEqual({ status: "ok" });
  });
});

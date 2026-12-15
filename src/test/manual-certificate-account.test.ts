import { describe, expect, it } from "vitest";
import { hasManualCertificateGrant } from "@/lib/manual-certificate-account";

describe("manual certificate account matching", () => {
  it("matches MO DAWABA exactly in the username or display name", () => {
    expect(hasManualCertificateGrant({ username: "MO DAWABA" })).toBe(true);
    expect(hasManualCertificateGrant({ username: "mo_dawaba" })).toBe(true);
    expect(hasManualCertificateGrant({ display_name: "Mo-Dawaba" })).toBe(true);
  });

  it("does not match partial names or unrelated accounts", () => {
    expect(hasManualCertificateGrant({ username: "MO DAWABA 2" })).toBe(false);
    expect(hasManualCertificateGrant({ username: "DAWABA" })).toBe(false);
    expect(hasManualCertificateGrant({ username: "another-student" })).toBe(false);
    expect(hasManualCertificateGrant(null)).toBe(false);
  });
});

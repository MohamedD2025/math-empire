import { describe, expect, it } from "vitest";

import { isAllowedPushEndpoint } from "@/lib/push-endpoint";

describe("push endpoint allowlist", () => {
  it("accepts endpoints from common official browser push services", () => {
    expect(isAllowedPushEndpoint("https://fcm.googleapis.com/fcm/send/device-token")).toBe(true);
    expect(isAllowedPushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/token")).toBe(true);
    expect(isAllowedPushEndpoint("https://push.services.mozilla.com/wpush/v2/token")).toBe(true);
    expect(isAllowedPushEndpoint("https://web.push.apple.com/device/token")).toBe(true);
    expect(isAllowedPushEndpoint("https://notify.windows.com/w/?token=value")).toBe(true);
    expect(isAllowedPushEndpoint("https://abc.notify.windows.com/w/?token=value")).toBe(true);
  });

  it("rejects non-HTTPS, local, private and non-provider hosts", () => {
    expect(isAllowedPushEndpoint("http://fcm.googleapis.com/fcm/send/token")).toBe(false);
    expect(isAllowedPushEndpoint("https://localhost/admin")).toBe(false);
    expect(isAllowedPushEndpoint("https://127.0.0.1/admin")).toBe(false);
    expect(isAllowedPushEndpoint("https://192.168.1.1/admin")).toBe(false);
    expect(isAllowedPushEndpoint("https://example.com/")).toBe(false);
    expect(isAllowedPushEndpoint("https://fcm.googleapis.com.attacker.example/")).toBe(false);
  });

  it("rejects credentials, custom ports and malformed values", () => {
    expect(isAllowedPushEndpoint("https://user@fcm.googleapis.com/path")).toBe(false);
    expect(isAllowedPushEndpoint("https://fcm.googleapis.com:8443/path")).toBe(false);
    expect(isAllowedPushEndpoint("not a URL")).toBe(false);
    expect(isAllowedPushEndpoint("https://fcm.googleapis.com/" + "x".repeat(2050))).toBe(false);
  });
});

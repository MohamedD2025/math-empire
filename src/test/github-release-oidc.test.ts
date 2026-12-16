import { describe, expect, it } from "vitest";
import { isTrustedGitHubReleaseClaims } from "@/lib/github-release-oidc.server";

const now = Date.now();
const validClaims = {
  iss: "https://token.actions.githubusercontent.com",
  aud: "math-empire-release",
  exp: Math.floor(now / 1000) + 120,
  nbf: Math.floor(now / 1000) - 5,
  repository: "MohamedD2025/math-empire",
  ref: "refs/heads/perf/cache-offline-20261214",
  event_name: "push",
  workflow_ref:
    "MohamedD2025/math-empire/.github/workflows/notify-release.yml@refs/heads/perf/cache-offline-20261214",
  sha: "a".repeat(40),
};

describe("GitHub release OIDC claims", () => {
  it("accepts a valid token claim set from the production notification workflow", () => {
    expect(isTrustedGitHubReleaseClaims(validClaims, now)).toBe(true);
  });

  it("rejects tokens from a different repository, branch, or workflow", () => {
    expect(
      isTrustedGitHubReleaseClaims({ ...validClaims, repository: "someone/else" }, now),
    ).toBe(
      false,
    );
    expect(
      isTrustedGitHubReleaseClaims({ ...validClaims, ref: "refs/heads/main" }, now),
    ).toBe(
      false,
    );
    expect(
      isTrustedGitHubReleaseClaims(
        {
          ...validClaims,
          workflow_ref: "MohamedD2025/math-empire/.github/workflows/other.yml@refs/heads/main",
        },
        now,
      ),
    ).toBe(false);
  });

  it("rejects expired, not-yet-valid, and malformed tokens", () => {
    expect(isTrustedGitHubReleaseClaims({ ...validClaims, exp: 1 }, now)).toBe(false);
    expect(
      isTrustedGitHubReleaseClaims(
        {
          ...validClaims,
          nbf: Math.floor(now / 1000) + 120,
        },
        now,
      ),
    ).toBe(false);
    expect(isTrustedGitHubReleaseClaims({ ...validClaims, sha: "not-a-commit" }, now)).toBe(false);
  });

  it("accepts the intended audience inside an audience array", () => {
    expect(
      isTrustedGitHubReleaseClaims(
        { ...validClaims, aud: ["other-audience", "math-empire-release"] },
        now,
      ),
    ).toBe(true);
  });
});

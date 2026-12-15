const TARGET_ACCOUNT = "modawaba";

function normalizeAccountLabel(value: string): string {
  return value.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** Match only the exact MO DAWABA profile name/username, not partial lookalikes. */
export function hasManualCertificateGrant(
  profile:
    | { username?: string | null; display_name?: string | null }
    | null
    | undefined,
): boolean {
  if (!profile) return false;
  return [profile.username, profile.display_name].some(
    (value) => typeof value === "string" && normalizeAccountLabel(value) === TARGET_ACCOUNT,
  );
}

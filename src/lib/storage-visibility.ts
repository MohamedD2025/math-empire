export function filterVisibleStoragePaths(
  requestedPaths: readonly string[],
  visiblePaths: readonly (string | null)[],
): string[] {
  const visible = new Set(
    visiblePaths.filter((path): path is string => typeof path === "string" && path.length > 0),
  );
  return [...new Set(requestedPaths)].filter((path) => visible.has(path));
}

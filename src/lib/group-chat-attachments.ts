export function filterLinkedGroupChatAttachmentPaths(
  requestedPaths: readonly string[],
  linkedPaths: readonly (string | null)[],
): string[] {
  const linked = new Set(linkedPaths.filter((path): path is string => path !== null));
  return [...new Set(requestedPaths)].filter((path) => linked.has(path));
}

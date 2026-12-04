import { describe, expect, it } from "vitest";

import { filterLinkedGroupChatAttachmentPaths } from "@/lib/group-chat-attachments";

describe("group-chat attachment links", () => {
  it("only returns unique file paths referenced by visible messages", () => {
    expect(
      filterLinkedGroupChatAttachmentPaths(
        ["student-a/notes.pdf", "student-b/hidden.pdf", "student-a/notes.pdf"],
        ["student-a/notes.pdf", null],
      ),
    ).toEqual(["student-a/notes.pdf"]);
  });
});

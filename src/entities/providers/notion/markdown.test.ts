import { describe, expect, it } from "vitest";

import { blocksToMarkdown } from "./markdown";
import { ingestMarkdownContent } from "../../ingestion";

describe("blocksToMarkdown", () => {
  it("does not turn a heading inside a code block into an entity", () => {
    const text = blocksToMarkdown([
      { type: "code", code: { rich_text: [{ plain_text: "# NotReal\nstill code" }] } },
      { type: "heading_1", heading_1: { rich_text: [{ plain_text: "Real" }] } },
    ]);

    expect(ingestMarkdownContent(text).map((entity) => entity.name)).toEqual(["Real"]);
  });

  it("does not invent an entity when the note is only a code block", () => {
    const text = blocksToMarkdown([{ type: "code", code: { rich_text: [{ plain_text: "# NotReal" }] } }]);

    expect(ingestMarkdownContent(text)).toEqual([]);
  });

  it("leaves a paragraph as its text", () => {
    expect(blocksToMarkdown([{ type: "paragraph", paragraph: { rich_text: [{ plain_text: "Hello" }] } }])).toBe("Hello");
  });
});

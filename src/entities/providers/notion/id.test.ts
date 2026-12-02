import { describe, expect, it } from "vitest";

import { extractNotionId } from "./id";

describe("extractNotionId", () => {
  it("keeps a bare page id", () => {
    expect(extractNotionId("0123456789abcdef0123456789abcdef")).toBe("0123456789abcdef0123456789abcdef");
    expect(extractNotionId("  12345678-1234-1234-1234-123456789abc  ")).toBe("12345678123412341234123456789abc");
  });

  it("uses the page id in the path when a view uuid is in the query", () => {
    expect(
      extractNotionId(
        "https://www.notion.so/Campaign-0123456789abcdef0123456789abcdef?v=12345678-1234-1234-1234-123456789abc",
      ),
    ).toBe("0123456789abcdef0123456789abcdef");
  });

  it("still reads an id that is only in the query", () => {
    expect(extractNotionId("https://www.notion.so/workspace?p=12345678-1234-1234-1234-123456789abc")).toBe(
      "12345678123412341234123456789abc",
    );
  });
});

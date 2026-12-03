import { afterEach, describe, expect, it, vi } from "vitest";

import { NotionApiClient } from "./api";

const platform = vi.hoisted(() => ({ OS: "web" }));

vi.mock("react-native", () => ({ Platform: platform }));

const block = {
  id: "b1",
  type: "paragraph",
  has_children: false,
  paragraph: { rich_text: [{ plain_text: "Hi" }] },
};

const page = (hasMore: boolean, nextCursor: string | null) =>
  new Response(JSON.stringify({ results: [block], has_more: hasMore, next_cursor: nextCursor }), { status: 200 });

describe("NotionApiClient pagination", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    platform.OS = "web";
  });

  it("encodes a cursor that contains reserved query characters", async () => {
    const urls: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      urls.push(String(url));
      return urls.length === 1 ? page(true, "a+b&c=d") : page(false, null);
    });

    await new NotionApiClient("token").fetchBlocks("0123456789abcdef0123456789abcdef");

    expect(urls[1]).toContain("start_cursor=a%2Bb%26c%3Dd");
  });

  it("sends a cursor without reserved characters unchanged", async () => {
    const urls: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      urls.push(String(url));
      return urls.length === 1 ? page(true, "abc") : page(false, null);
    });

    await new NotionApiClient("token").fetchBlocks("0123456789abcdef0123456789abcdef");

    expect(urls[1]).toContain("start_cursor=abc");
  });
});

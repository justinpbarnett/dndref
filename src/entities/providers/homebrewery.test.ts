import { afterEach, describe, expect, it, vi } from "vitest";

const fetchMock = vi.hoisted(() => vi.fn());

vi.mock("react-native", () => ({ Platform: { OS: "web" } }));

import { HomebreweryProvider } from "./homebrewery";

const brewUrl = async (input: string): Promise<string> => {
  fetchMock.mockResolvedValue(new Response(JSON.stringify({ text: "# A\n\n**Type:** NPC\n\nHi." }), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
  await new HomebreweryProvider(input).load();
  return String(fetchMock.mock.calls.at(-1)?.[0]);
};

describe("HomebreweryProvider", () => {
  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
  });

  it("keeps a bare id when a slash was pasted after it", async () => {
    await expect(brewUrl("abc/")).resolves.toBe("https://proxy.dndref.com/homebrewery/api/brew/abc");
  });

  it("keeps the id on a trailing-slash link that is not a share or edit url", async () => {
    await expect(brewUrl("https://homebrewery.naturalcrit.com/print/abc/")).resolves.toBe(
      "https://proxy.dndref.com/homebrewery/api/brew/abc",
    );
  });

  it("still reads a share or edit link", async () => {
    await expect(brewUrl("https://homebrewery.naturalcrit.com/share/abc")).resolves.toBe(
      "https://proxy.dndref.com/homebrewery/api/brew/abc",
    );
    await expect(brewUrl("https://homebrewery.naturalcrit.com/share/abc/")).resolves.toBe(
      "https://proxy.dndref.com/homebrewery/api/brew/abc",
    );
    await expect(brewUrl("https://homebrewery.naturalcrit.com/share/abc/print")).resolves.toBe(
      "https://proxy.dndref.com/homebrewery/api/brew/abc",
    );
    await expect(brewUrl("abc")).resolves.toBe("https://proxy.dndref.com/homebrewery/api/brew/abc");
  });
});

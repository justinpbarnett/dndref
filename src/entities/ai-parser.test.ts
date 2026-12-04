import { afterEach, describe, expect, it, vi } from "vitest";

const fetchMock = vi.hoisted(() => vi.fn());

vi.mock("react-native", () => ({ Platform: { OS: "web" } }));

import { parseWithAI } from "./ai-parser";

const reply = (text: string | null) =>
  new Response(JSON.stringify(text === null ? { content: null } : { content: [{ text }] }), { status: 200 });

describe("parseWithAI", () => {
  afterEach(() => {
    fetchMock.mockReset();
    vi.unstubAllGlobals();
  });

  it("reads the first JSON array when later text contains a bracket", async () => {
    fetchMock.mockResolvedValue(
      reply('[{"name":"Gorm","type":"NPC","aliases":[],"summary":"Smith."}]\nSee [PHB].'),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(parseWithAI("notes", "key")).resolves.toMatchObject([
      { name: "Gorm", type: "NPC", summary: "Smith.", aliases: [] },
    ]);
  });

  it("keeps a bracket that sits inside a string", async () => {
    fetchMock.mockResolvedValue(
      reply('[{"name":"Gorm","type":"NPC","aliases":[],"summary":"See ] the gate."}]'),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(parseWithAI("notes", "key")).resolves.toMatchObject([{ name: "Gorm", summary: "See ] the gate." }]);
  });

  it("reports a missing message instead of throwing on an empty content field", async () => {
    fetchMock.mockResolvedValue(reply(null));
    vi.stubGlobal("fetch", fetchMock);

    await expect(parseWithAI("notes", "key")).rejects.toThrow("AI returned no JSON array");
  });
});

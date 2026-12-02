import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fetchMock = vi.hoisted(() => vi.fn());
const ingestionMocks = vi.hoisted(() => ({ ingestMarkdownContent: vi.fn() }));

const platform = vi.hoisted(() => ({ OS: "web" }));

vi.mock("react-native", () => ({ Platform: platform }));
vi.mock("../ingestion", () => ingestionMocks);

import { ingestMarkdownContent } from "../ingestion";
import { extractGoogleDocId, fetchGoogleDocText, GoogleDocsProvider } from "./google-docs";

const mockedIngestMarkdownContent = vi.mocked(ingestMarkdownContent);

describe("GoogleDocsProvider", () => {
  beforeEach(() => {
    platform.OS = "web";
    fetchMock.mockReset();
    mockedIngestMarkdownContent.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => vi.unstubAllGlobals());

  it("reads the document id from a logged-in Google Docs link", async () => {
    expect(extractGoogleDocId("https://docs.google.com/document/u/0/d/doc_123/edit")).toBe("doc_123");
    expect(extractGoogleDocId("https://docs.google.com/document/u/1/d/doc_123/edit?usp=sharing")).toBe("doc_123");

    fetchMock.mockResolvedValue(textResponse(""));
    await fetchGoogleDocText("https://docs.google.com/document/u/0/d/doc_123/edit");

    expect(fetchMock).toHaveBeenCalledWith(
      "https://proxy.dndref.com/google-docs/document/d/doc_123/export?format=txt",
      expect.anything(),
    );
  });

  it("fetches the exported document text through the browser CORS proxy", async () => {
    fetchMock.mockResolvedValue(textResponse("# Moonlit Bazaar"));

    await expect(fetchGoogleDocText("https://docs.google.com/document/d/doc_123/edit")).resolves.toBe(
      "# Moonlit Bazaar",
    );

    expect(fetchMock).toHaveBeenCalledWith(
      "https://proxy.dndref.com/google-docs/document/d/doc_123/export?format=txt",
      expect.anything(),
    );
  });

  it("exports straight from Google Docs on native, from a URL or a bare id", async () => {
    platform.OS = "ios";
    fetchMock.mockImplementation(async () => textResponse(""));

    await fetchGoogleDocText("https://docs.google.com/document/d/doc_123/edit#heading=h.1");
    await fetchGoogleDocText("doc_123");

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "https://docs.google.com/document/d/doc_123/export?format=txt",
      "https://docs.google.com/document/d/doc_123/export?format=txt",
    ]);
  });

  it("loads fetched document text through shared ingestion", async () => {
    const documentText = `
## Moonlit Bazaar
Type: place
Aliases: Night Market

Open only under the new moon.
`;
    const ingestedEntities = [
      {
        id: "moonlit-bazaar",
        name: "Moonlit Bazaar",
        type: "Location" as const,
        aliases: ["Night Market"],
        summary: "Open only under the new moon.",
      },
    ];
    fetchMock.mockResolvedValue(textResponse(documentText));
    mockedIngestMarkdownContent.mockReturnValue(ingestedEntities);

    const entities = await new GoogleDocsProvider("https://docs.google.com/document/d/doc_123/edit").load();

    expect(mockedIngestMarkdownContent).toHaveBeenCalledOnce();
    expect(mockedIngestMarkdownContent).toHaveBeenCalledWith(documentText);
    expect(entities).toBe(ingestedEntities);
  });

  it("surfaces failed public document exports through the provider failure path", async () => {
    fetchMock.mockResolvedValue(textResponse("", 403));

    await expect(new GoogleDocsProvider("doc_123").load()).rejects.toThrow("Google Docs fetch failed: 403");
    expect(mockedIngestMarkdownContent).not.toHaveBeenCalled();
  });

  it("keeps browser CORS errors on the existing user-friendly path", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    await expect(fetchGoogleDocText("doc_123")).rejects.toThrow(
      "Cannot reach Google Docs from the browser (CORS). Use the iOS app or paste content via file upload.",
    );
  });
});

const textResponse = (body: string, status = 200) => new Response(body, { status });

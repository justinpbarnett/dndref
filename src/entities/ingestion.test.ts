import { describe, expect, it } from "vitest";

import { ingestEntityRecords, ingestJsonContent, ingestMarkdownContent, normalizeIngestedEntity } from "./ingestion";

describe("world data ingestion", () => {
  it("normalizes entity type, ids, aliases, and summaries for shared ingested records", () => {
    expect(
      normalizeIngestedEntity(
        {
          name: " The Argent Key! ",
          type: "artifact weapon",
          aliases: [" key ", "", 7, "silver key"],
          description: "  Opens the Moon Door.  ",
        },
        { idPrefix: "upload", idNamespace: 42, index: 3 },
      ),
    ).toEqual({
      id: "upload-the-argent-key-42-3",
      name: "The Argent Key!",
      type: "Item",
      aliases: ["key", "silver key"],
      summary: "Opens the Moon Door.",
    });
  });

  it("keeps the full details a source carries alongside the card summary", () => {
    expect(
      normalizeIngestedEntity({
        name: "Scarab of Protection",
        type: "item",
        summary: "Rare. A beetle-shaped medallion.",
        details: "Rare. A beetle-shaped medallion. It has 12 charges.",
      }),
    ).toMatchObject({
      summary: "Rare. A beetle-shaped medallion.",
      details: "Rare. A beetle-shaped medallion. It has 12 charges.",
    });
  });

  it("keeps the id a source already owns instead of building one", () => {
    expect(normalizeIngestedEntity({ name: "Goblin" }, { id: "srd-monster-goblin", idPrefix: "srd-monster" })).toMatchObject(
      { id: "srd-monster-goblin" },
    );
    expect(normalizeIngestedEntity({ name: "Goblin" }, { idPrefix: "srd-monster" })).toMatchObject({
      id: "srd-monster-goblin",
    });
  });

  it("uses the description when the summary is blank", () => {
    expect(
      normalizeIngestedEntity({ name: "Zyxqor", type: "NPC", summary: "", description: "A singular villain." }),
    ).toMatchObject({ summary: "A singular villain." });
    expect(
      normalizeIngestedEntity({ name: "Zyxqor", summary: "   ", description: "  A singular villain.  " }),
    ).toMatchObject({ summary: "A singular villain." });
    expect(normalizeIngestedEntity({ name: "Zyxqor", summary: "Kept.", description: "Ignored." })).toMatchObject({
      summary: "Kept.",
    });
  });

  it("drops records no world source could name", () => {
    expect(ingestEntityRecords([null, { name: "  " }, "text", { name: "Lord Ember" }, { type: "NPC" }])).toEqual([
      { id: "lord-ember-0", name: "Lord Ember", type: "Unknown", aliases: [], summary: "" },
    ]);
  });

  it("keeps markdown/text parsing behavior while using shared normalization", () => {
    const entities = ingestMarkdownContent(`
## Moonlit Bazaar
Type: place
Aliases: Night Market; Bazaar | moon market

Open only under the new moon.

### Captain Aria
**Type:** character
**Aliases:** Aria, the captain

Commands the east watch.
`);

    expect(entities).toEqual([
      {
        id: "moonlit-bazaar",
        name: "Moonlit Bazaar",
        type: "Location",
        aliases: ["Night Market", "Bazaar", "moon market"],
        summary: "Open only under the new moon.",
      },
      {
        id: "captain-aria",
        name: "Captain Aria",
        type: "NPC",
        aliases: ["Aria", "the captain"],
        summary: "Commands the east watch.",
      },
    ]);
  });

  it("does not ingest a heading inside a closed fence", () => {
    const fenced = ingestMarkdownContent("# Real\n\nKept.\n\n```\n## NotReal\n\nHidden.\n```\n\n# AlsoReal\n\nKept too.\n");
    const tilded = ingestMarkdownContent("# Real\n\n~~~\n## NotReal\n~~~\n\n# AlsoReal\n\nKept.\n");
    const inline = ingestMarkdownContent("# Real\n\nSee ``` not a fence.\n\n# Next\n\nBody.\n");

    expect(fenced.map((entity) => entity.name)).toEqual(["Real", "AlsoReal"]);
    expect(tilded.map((entity) => entity.name)).toEqual(["Real", "AlsoReal"]);
    expect(inline.map((entity) => entity.name)).toEqual(["Real", "Next"]);
  });

  it("does not ingest a heading inside an HTML comment", () => {
    const commented = ingestMarkdownContent("# Real\n\nBody.\n\n<!--\n## CommentedOut\n-->\n\n# After\n\nBody.\n");

    expect(commented.map((entity) => entity.name)).toEqual(["Real", "After"]);
  });

  it("ingests JSON arrays with upload-style ids and description fallback summaries", () => {
    const entities = ingestJsonContent(
      JSON.stringify([
        {
          name: "Lady Seraphine Voss",
          type: "person",
          aliases: ["Seraphine", " Lady Voss "],
          description: "Spymaster of the Dawnwarden Order.",
        },
        { name: "", type: "npc" },
        { nope: "missing name" },
      ]),
      { idPrefix: "upload", idNamespace: 1234 },
    );

    expect(entities).toEqual([
      {
        id: "upload-lady-seraphine-voss-1234-0",
        name: "Lady Seraphine Voss",
        type: "NPC",
        aliases: ["Seraphine", "Lady Voss"],
        summary: "Spymaster of the Dawnwarden Order.",
      },
    ]);
  });
});

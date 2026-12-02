import { afterEach, describe, it, expect, vi } from "vitest";

import { EntityDetector } from "./detector";
import { ingestMarkdownContent } from "./ingestion";

import { slugify, normalizeEntityType, EntityType } from "./index";

describe("EntityDetector", () => {
  const entities = [
    {
      id: "gimble-lock",
      name: "Gimble Lock",
      type: "NPC" as EntityType,
      aliases: ["the bard"],
      summary: "A bard",
      image: undefined,
    },
    {
      id: "iron-fist",
      name: "Iron Fist",
      type: "NPC" as EntityType,
      aliases: [],
      summary: "A fighter",
      image: undefined,
    },
    {
      id: "tavern",
      name: "The Prancing Pony",
      type: "Location" as EntityType,
      aliases: ["pony", "tavern"],
      summary: "A tavern",
      image: undefined,
    },
  ];
  const detector = new EntityDetector(entities);

  it.each([
    ["Gimble", "Gimble Lock"],
    ["the bard", "Gimble Lock"],
    ["The Prancing Pony", "The Prancing Pony"],
  ])("detects %s as %s", (input, expectedName) =>
    expect(detector.detect(input).map((e) => e.name)).toContain(expectedName),
  );

  it.each(["the", "xyzzyplugh", ""])("returns no entities for %p", (input) =>
    expect(detector.detect(input)).toHaveLength(0),
  );

  it("deduplicates multiple matches to same entity", () => {
    expect(detector.detect("Gimble Lock is the bard").map((e) => e.name)).toEqual(["Gimble Lock"]);
  });

  // `minWordChars` filters the transcript side. A name that short is never
  // searched on its own, whatever the table has been named.
  it("never searches transcript words below the minimum, whatever the table has been named", () => {
    const shortNamed = new EntityDetector([
      { id: "elm", name: "Elm", type: "Location" as EntityType, aliases: [], summary: "An old elm" },
    ]);

    expect(shortNamed.detect("They camped by the Elm")).toHaveLength(0);
  });

  it("searches multi-word phrases so a name is found mid-sentence", () => {
    expect(detector.detect("they walk into The Prancing Pony at dusk").map((e) => e.name)).toContain(
      "The Prancing Pony",
    );
  });

  it("matches a multi-word name without its leading article", () => {
    expect(detector.detect("they reach the Prancing Pony at dusk").map((e) => e.name)).toContain("The Prancing Pony");
  });

  it.each(["Gymble", "Gimbel", "Gimbl", "Gymble Lock"])("treats %s as a misspelling of Gimble Lock", (input) => {
    expect(detector.detect(input).map((e) => e.name)).toContain("Gimble Lock");
  });

  // Every other test here builds a detector without naming a mode, which is what
  // pins the default. These pin the other side: the ruleset a table picks
  // decides how its names are matched, in the build it is already running.
  describe("asked for exact matching", () => {
    it("will not answer to a partial name", () => {
      const exact = new EntityDetector(entities, "exact");

      expect(exact.detect("Gimble walks in")).toHaveLength(0);
      expect(exact.detect("Gimble Lock walks in").map((e) => e.name)).toEqual(["Gimble Lock"]);
    });

    it("still answers to a partial name when the same index is matched fuzzily", () => {
      expect(new EntityDetector(entities, "fuzzy").detect("Gimble walks in").map((e) => e.name)).toContain(
        "Gimble Lock",
      );
    });
  });
});

describe("custom world names", () => {
  const notes = `
# The Dawnwarden Order
**Type:** Faction
**Aliases:** the Order, Dawnwardens

# The Quiet Houses
**Type:** Faction
**Aliases:** the order, The Ruins

# The Hidden Court
**Type:** Faction
**Aliases:** the Order

The city never uses the long name.

# Gorm
**Type:** NPC

# Zythe
**Type:** NPC
`;
  const detector = new EntityDetector(ingestMarkdownContent(notes));
  const names = (transcript: string) => detector.detect(transcript).map((entity) => entity.name).sort();

  it("hears a determiner alias in either case when the word is not in the title", () => {
    expect(names("the order")).toEqual(["The Hidden Court", "The Quiet Houses"]);
    expect(names("word came from the order")).toEqual(["The Hidden Court", "The Quiet Houses"]);
    expect(names("the ruins")).toEqual(["The Quiet Houses"]);
    expect(names("the ruins below")).toEqual(["The Quiet Houses"]);
  });

  it("hears a faction whose heading is that proper name", () => {
    const named = new EntityDetector(
      ingestMarkdownContent(`
# The Order
**Type:** Faction
`),
    );
    expect(named.detect("the order").map((entity) => entity.name)).toEqual(["The Order"]);
    expect(named.detect("we joined the order").map((entity) => entity.name)).toEqual(["The Order"]);
  });

  it("stays silent when the word was cut from the title", () => {
    expect(names("the order")).not.toContain("The Dawnwarden Order");
    expect(names("Dawnwardens")).toEqual(["The Dawnwarden Order"]);
  });

  it.each([
    "order",
    "I want to order another round",
    "keep the formation compact",
    "The crown of the hill is bare",
    "A blade of grass is stuck to the grey cloak",
    "make",
    "germ",
    "gore",
    "gory",
    "form",
    "card",
    "yard",
  ])("does not raise a card for the everyday wording %s", (transcript) => {
    expect(names(transcript)).toEqual([]);
  });

  it.each([
    ["Gorn", "Gorm"],
    ["Gormm", "Gorm"],
    ["Goorm", "Gorm"],
    ["Zyth", "Zythe"],
    ["Zythee", "Zythe"],
    ["Zyghe", "Zythe"],
  ])("hears the misheard short name %s as %s", (transcript, expected) => {
    expect(names(transcript)).toEqual([expected]);
  });

  it("does not spend a trailing s on a short name", () => {
    expect(names("Gorms")).toEqual([]);
  });
});

describe("short custom names", () => {
  const detector = new EntityDetector(
    ingestMarkdownContent(`
# Gorm
**Type:** NPC

# Kael
**Type:** NPC

# Vex
**Type:** NPC

# Lira
**Type:** NPC

# Tor
**Type:** NPC

# Bryn
**Type:** NPC

# Mira
**Type:** NPC
`),
  );
  const names = (transcript: string) => detector.detect(transcript).map((entity) => entity.name).sort();

  it.each([
    "she wore a grey cloak",
    "tie the ropes and climb",
    "play the harp",
    "hardy folk",
    "don't drown the captive",
    "ogle",
    "lama",
    "kale",
    "keel",
    "mire",
    "liar",
    "lire",
    "bran",
  ])("stays silent for %s", (transcript) => {
    expect(names(transcript)).toEqual([]);
  });

  it.each(["Gorn", "gormm", "goorm"])("hears %s as Gorm", (transcript) => {
    expect(names(transcript)).toEqual(["Gorm"]);
  });
});

describe("catalog spellings", () => {
  const worg = { id: "worg", name: "Worg", type: "NPC" as EntityType, aliases: [], summary: "" };

  it("one-edits a notes name and not the same spelling from the catalog", () => {
    const notes = new EntityDetector([worg]);
    const catalog = new EntityDetector([{ ...worg, id: "srd-worg", catalog: true }]);
    expect(notes.detect("worb").map((entity) => entity.name)).toEqual(["Worg"]);
    expect(notes.detect("wore")).toEqual([]);
    expect(catalog.detect("worb")).toEqual([]);
    expect(catalog.detect("worg").map((entity) => entity.name)).toEqual(["Worg"]);
  });
});

describe("soft hyphen", () => {
  const valdrath = { id: "valdrath", name: "Valdrath", type: "NPC" as EntityType, aliases: [], summary: "" };

  it("hears a name when a soft hyphen was pasted into the middle", () => {
    const detector = new EntityDetector([valdrath]);
    expect(detector.detect("Vald\u00adrath watches").map((entity) => entity.name)).toEqual(["Valdrath"]);
    const pasted = new EntityDetector([{ ...valdrath, name: "Vald\u00adrath" }]);
    expect(pasted.detect("Valdrath watches").map((entity) => entity.name)).toEqual(["Vald\u00adrath"]);
  });
});

describe("slugify", () => {
  it.each([
    ["GIMBLE", "gimble"],
    ["Gimble Lock", "gimble-lock"],
    ["Test!@#$%", "test"],
  ])("slugifies %s", (input, expected) => expect(slugify(input)).toBe(expected));
});

describe("normalizeEntityType", () => {
  it.each([
    ["npc", "NPC"],
    ["character", "NPC"],
    ["person", "NPC"],
    ["location", "Location"],
    ["place", "Location"],
    ["city", "Location"],
    ["xyz", "Unknown"],
  ] as const)("normalizes %s", (input, expected) => expect(normalizeEntityType(input)).toBe(expected));
});

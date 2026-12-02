import { describe, expect, it } from "vitest";

import { alignExactEnds, alignSpokenEnds } from "./match-end";

describe("match ends", () => {
  it("ends each spoken word on the character after its last letter", () => {
    const line = "Valdrath watches from the throne";
    expect(alignSpokenEnds(line, ["valdrath", "watches", "from", "the", "throne"])).toEqual([8, 16, 21, 25, 32]);
  });

  it("closes an apostrophe inside the word and ends after the last letter", () => {
    expect(alignSpokenEnds("Gaea's Cradle", ["gaeas", "cradle"])).toEqual([6, 13]);
    expect(alignSpokenEnds("Gaea\u2019s Cradle", ["gaeas", "cradle"])).toEqual([6, 13]);
  });

  it("ends a diacritic on the original character", () => {
    expect(alignSpokenEnds("sailed to Faer\u00fbn", ["sailed", "to", "faerun"])).toEqual([6, 9, 16]);
  });

  it("drops a catalog bonus before counting the next word", () => {
    expect(alignSpokenEnds("Weapon, +1, +2, or +3", ["weapon"])).toEqual([6]);
  });

  it("keeps digits in an exact name", () => {
    expect(alignExactEnds("Eight-and-a-Half-Tails", ["eight", "and", "a", "half", "tails"])).toEqual([
      5, 9, 11, 16, 22,
    ]);
  });

  it("gives up the ends rather than a different word list", () => {
    expect(alignSpokenEnds("Valdrath", ["nope"])).toEqual([8]);
  });

  it("keeps a Latin word's end when a capital sigma is the only fold difference", () => {
    const line = "Valdrath \u039a\u039f\u03a3\u039c\u039f\u03a3";
    expect(alignSpokenEnds(line, ["valdrath"])).toEqual([8]);
    expect(alignExactEnds(line, ["valdrath"])).toEqual([8]);
    expect(alignSpokenEnds("\u039a\u039f\u03a3\u039c\u039f\u03a3 Valdrath", ["valdrath"])).toEqual([15]);
  });

  it("keeps a word together when a soft hyphen sits inside it", () => {
    const line = "Vald\u00adrath watches";
    expect(alignSpokenEnds(line, ["valdrath", "watches"])).toEqual([9, 17]);
    expect(line[8]).toBe("h");
  });

  it("ends a word on its last letter when an emoji precedes it", () => {
    const line = "\uD83D\uDE00 Valdrath watches";
    const valdrathEnd = line.indexOf("Valdrath") + "Valdrath".length;
    expect(alignSpokenEnds(line, ["valdrath", "watches"])).toEqual([valdrathEnd, line.length]);
    expect(line[valdrathEnd - 1]).toBe("h");

    const exact = "\uD83D\uDE00\uD83D\uDE00 Lightning Bolt";
    const lightningEnd = exact.indexOf("Lightning") + "Lightning".length;
    expect(alignExactEnds(exact, ["lightning", "bolt"])).toEqual([lightningEnd, exact.length]);
  });
});

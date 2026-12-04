import type { Entity, EntityIndex } from "./index";

type MarkdownBlock = { name: string; body: string };
type MarkdownEntityRecord = Partial<Record<"name" | "type" | "aliases" | "summary", unknown>>;
type MarkdownEntityNormalizer = (record: MarkdownEntityRecord) => Entity | null;

export function ingestMarkdownContentWithNormalizer(content: string, normalizeEntity: MarkdownEntityNormalizer): EntityIndex {
  const visible = maskedForHeadings(content);
  const blocks = getHeadingBlocks(visible);
  const sourceBlocks = blocks.length > 0 ? blocks : getFallbackBlock(visible);

  return sourceBlocks
    .map((block) => normalizeMarkdownBlock(block, normalizeEntity))
    .filter((entity): entity is Entity => entity !== null);
}

function normalizeMarkdownBlock(block: MarkdownBlock, normalizeEntity: MarkdownEntityNormalizer): Entity | null {
  const name = cleanHeading(block.name);
  let rawType = "";
  let rawAliases = "";
  const summaryLines: string[] = [];

  for (const line of block.body.split("\n")) {
    const trimmed = line.trim();
    if (trimmed === "---") continue;

    const field = parseField(trimmed);
    if (field?.key === "type") {
      rawType = field.value;
      continue;
    }
    if (field?.key === "aliases") {
      rawAliases = field.value;
      continue;
    }

    if (!trimmed && summaryLines.length === 0) continue;
    summaryLines.push(line);
  }

  return normalizeEntity({
    name,
    type: rawType,
    aliases: rawAliases,
    summary: summaryLines.join("\n"),
  });
}

function getHeadingBlocks(content: string): MarkdownBlock[] {
  const headingRe = /^(#{1,3})\s+(.+?)\s*#*\s*$/gm;
  const matches = Array.from(content.matchAll(headingRe));

  return matches.map((match, index) => {
    const start = (match.index ?? 0) + match[0].length;
    return { name: match[2], body: content.slice(start, matches[index + 1]?.index ?? content.length) };
  });
}

function getFallbackBlock(content: string): MarkdownBlock[] {
  const lines = content.trim().split("\n");
  const name = lines.shift()?.trim() ?? "";
  return name ? [{ name, body: lines.join("\n") }] : [];
}

type LineSpan = { text: string; start: number; end: number };
type FenceOpener = { marker: "`" | "~"; size: number };

function maskedForHeadings(content: string): string {
  const ranges = closedRegions(content);
  if (ranges.length === 0) return content;

  let out = "";
  let cursor = 0;
  for (const [start, end] of ranges) {
    out += content.slice(cursor, start) + content.slice(start, end).replace(/[^\n\r]/g, " ");
    cursor = end;
  }
  return out + content.slice(cursor);
}

function linesOf(content: string): LineSpan[] {
  const lines: LineSpan[] = [];
  let start = 0;
  for (let index = 0; index < content.length; index++) {
    if (content[index] !== "\n") continue;
    const end = index > start && content[index - 1] === "\r" ? index - 1 : index;
    lines.push({ text: content.slice(start, end), start, end });
    start = index + 1;
  }
  if (start < content.length || lines.length === 0) lines.push({ text: content.slice(start), start, end: content.length });
  return lines;
}

function indentIndex(line: string): number | null {
  let column = 0;
  let index = 0;
  while (index < line.length && (line[index] === " " || line[index] === "\t")) {
    column += line[index] === " " ? 1 : 4 - (column % 4);
    if (column > 3) return null;
    index += 1;
  }
  return index;
}

function fenceOpener(line: string): FenceOpener | null {
  const index = indentIndex(line);
  if (index === null) return null;
  const marker = line[index];
  if (marker !== "`" && marker !== "~") return null;
  let size = 0;
  while (line[index + size] === marker) size += 1;
  if (size < 3) return null;
  if (marker === "`" && line.slice(index + size).includes("`")) return null;
  return { marker, size };
}

function isFenceClose(line: string, opener: FenceOpener): boolean {
  const index = indentIndex(line);
  if (index === null) return false;
  let size = 0;
  while (line[index + size] === opener.marker) size += 1;
  if (size < opener.size) return false;
  return /^[ \t]*$/.test(line.slice(index + size));
}

function closedRegions(content: string): Array<[number, number]> {
  const lines = linesOf(content);
  const ranges: Array<[number, number]> = [];
  let index = 0;
  while (index < lines.length) {
    const opener = fenceOpener(lines[index].text);
    if (opener) {
      let close = -1;
      for (let next = index + 1; next < lines.length; next++) {
        if (isFenceClose(lines[next].text, opener)) {
          close = next;
          break;
        }
      }
      if (close >= 0) ranges.push([lines[index].start, lines[close].end]);
      index = close >= 0 ? close + 1 : index + 1;
      continue;
    }

    const comment = commentSpan(lines, index);
    if (comment) {
      ranges.push(comment.range);
      index = comment.next;
      continue;
    }
    index += 1;
  }
  return ranges;
}

function commentSpan(lines: LineSpan[], index: number): { range: [number, number]; next: number } | null {
  const line = lines[index];
  const indent = indentIndex(line.text);
  if (indent === null || !line.text.startsWith("<!--", indent)) return null;

  const open = line.start + indent;
  const same = line.text.indexOf("-->", indent + 4);
  if (same >= 0) return { range: [open, line.start + same + 3], next: index + 1 };

  for (let next = index + 1; next < lines.length; next++) {
    const at = lines[next].text.indexOf("-->");
    if (at >= 0) return { range: [open, lines[next].start + at + 3], next: next + 1 };
  }
  return null;
}

const cleanHeading = (name: string) => name.replace(/\*\*/g, "").trim();

function parseField(line: string): { key: string; value: string } | null {
  const match = line.match(/^(?:[-*]\s*)?(?:\*\*)?([^:*]+):(?:\*\*)?\s*(.+)$/);
  if (!match) return null;

  return { key: match[1].replace(/\*/g, "").trim().toLowerCase(), value: match[2].trim() };
}

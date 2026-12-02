export function extractNotionId(urlOrId: string): string {
  const cleaned = urlOrId.trim();
  const path = cleaned.split("#")[0]?.split("?")[0] ?? cleaned;
  return firstNotionId(path) ?? firstNotionId(cleaned) ?? cleaned;
}

const firstNotionId = (value: string): string | null => {
  const uuid = value.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
  if (uuid) return uuid[0].replace(/-/g, "");
  const hex = value.match(/[0-9a-f]{32}/i);
  return hex ? hex[0] : null;
};

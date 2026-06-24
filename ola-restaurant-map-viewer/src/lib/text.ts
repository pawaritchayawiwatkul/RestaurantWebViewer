const EMPTY_VALUES = new Set(["", "NULL", "N/A", "NAN", "UNDEFINED"]);

export function normalizeString(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }
  const trimmed = String(value).trim();
  return EMPTY_VALUES.has(trimmed.toUpperCase()) ? "" : trimmed;
}

export function toReadableLabel(value: string): string {
  return normalizeString(value)
    .toLowerCase()
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function normalizeSearchText(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase();
}

export function splitMultiValue(value: string): string[] {
  return normalizeString(value)
    .split(/[;,|]/)
    .map((item) => normalizeString(item))
    .filter(Boolean);
}

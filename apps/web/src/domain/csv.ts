export type CsvCellValue = string | number | null | undefined;

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;
const PLAIN_NUMBER_RE = /^-?\d+(?:\.\d+)?$/;
const NEEDS_QUOTING_RE = /[",\r\n]/;

/**
 * Escapes a single CSV cell per RFC 4180 and neutralizes spreadsheet formula
 * injection by prefixing risky string values with a leading apostrophe.
 * Plain numeric values (including negative numbers) are left intact.
 */
export function escapeCsvCell(value: CsvCellValue): string {
  if (value == null) return "";
  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : "";
  }

  let text = String(value);
  if (FORMULA_PREFIX_RE.test(text) && !PLAIN_NUMBER_RE.test(text)) {
    text = `'${text}`;
  }

  if (NEEDS_QUOTING_RE.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

export type FormatCsvOptions = {
  bom?: boolean;
  lineEnding?: "\n" | "\r\n";
  trailingNewline?: boolean;
};

export function formatCsv(
  header: ReadonlyArray<string>,
  rows: ReadonlyArray<ReadonlyArray<CsvCellValue>>,
  options: FormatCsvOptions = {},
): string {
  const { bom = true, lineEnding = "\r\n", trailingNewline = true } = options;
  const lines = [
    header.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  const body = lines.join(lineEnding) + (trailingNewline ? lineEnding : "");
  return bom ? `\uFEFF${body}` : body;
}

/**
 * Produces a safe ASCII/header-friendly `.csv` filename for `Content-Disposition`.
 * Strips control characters (including CR/LF), path separators, quotes, and semicolons.
 */
export function sanitizeCsvFilename(
  raw: string,
  fallback = "export",
): string {
  const cleaned = raw
    .replace(/[\x00-\x1f\x7f\\/:*?"<>|;]/g, "")
    .replace(/\s+/g, " ")
    .replace(/\.csv$/i, "")
    .replace(/^[.\s]+|[.\s]+$/g, "");
  const base = cleaned || fallback;
  return `${base}.csv`;
}

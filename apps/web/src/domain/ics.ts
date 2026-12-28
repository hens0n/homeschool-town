export type IcsEventItem = {
  uid: string;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  description?: string;
  categories?: string;
  url?: string;
};

/** RFC 5545 text escaping for SUMMARY, DESCRIPTION, CATEGORIES. */
export function escapeIcsText(value: string): string {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll(";", "\\;")
    .replaceAll(",", "\\,")
    .replaceAll(/\r\n|\r|\n/g, "\\n");
}

/** Fold long content lines to 75 octets per RFC 5545 section 3.1. */
export function foldIcsLine(line: string): string {
  const maxBytes = 75;
  if (Buffer.byteLength(line, "utf8") <= maxBytes) return line;

  const chunks: string[] = [];
  let current = "";
  let currentBytes = 0;

  for (const char of line) {
    const charBytes = Buffer.byteLength(char, "utf8");
    const limit = chunks.length === 0 ? maxBytes : maxBytes - 1;
    if (currentBytes + charBytes > limit && current.length > 0) {
      chunks.push(current);
      current = char;
      currentBytes = charBytes;
    } else {
      current += char;
      currentBytes += charBytes;
    }
  }
  if (current.length > 0) {
    chunks.push(current);
  }
  return chunks.join("\r\n ");
}

/** Format YYYY-MM-DD as RFC 5545 compact date YYYYMMDD. */
export function formatIcsDateValue(isoDate: string): string {
  return isoDate.replaceAll("-", "");
}

/** Return the next calendar day in YYYY-MM-DD (for exclusive all-day DTEND). */
export function nextIsoDay(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + 1, 12, 0, 0));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function formatDtstamp(now: Date): string {
  const yy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(now.getUTCDate()).padStart(2, "0");
  const hh = String(now.getUTCHours()).padStart(2, "0");
  const mi = String(now.getUTCMinutes()).padStart(2, "0");
  const ss = String(now.getUTCSeconds()).padStart(2, "0");
  return `${yy}${mm}${dd}T${hh}${mi}${ss}Z`;
}

export function buildIcsCalendar(options: {
  calendarName: string;
  events: IcsEventItem[];
  now?: Date;
}): string {
  const dtstamp = formatDtstamp(options.now ?? new Date());
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Homeschool Town//Calendar Feed//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    foldIcsLine(`X-WR-CALNAME:${escapeIcsText(options.calendarName)}`),
  ];

  for (const event of options.events) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(event.date)) continue;
    lines.push("BEGIN:VEVENT");
    lines.push(foldIcsLine(`UID:${escapeIcsText(event.uid)}`));
    lines.push(`DTSTAMP:${dtstamp}`);
    lines.push(`DTSTART;VALUE=DATE:${formatIcsDateValue(event.date)}`);
    lines.push(`DTEND;VALUE=DATE:${formatIcsDateValue(nextIsoDay(event.date))}`);
    lines.push(foldIcsLine(`SUMMARY:${escapeIcsText(event.title)}`));
    if (event.description) {
      lines.push(
        foldIcsLine(`DESCRIPTION:${escapeIcsText(event.description)}`),
      );
    }
    if (event.categories) {
      lines.push(foldIcsLine(`CATEGORIES:${escapeIcsText(event.categories)}`));
    }
    if (event.url) {
      lines.push(foldIcsLine(`URL:${event.url}`));
    }
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}

export function sanitizeIcsFilename(name: string): string {
  const slug = name
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${slug || "homeschool-town-calendar"}.ics`;
}

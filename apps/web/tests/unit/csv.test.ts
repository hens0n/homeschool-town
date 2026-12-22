import { describe, expect, it } from "vitest";
import { escapeCsvCell, formatCsv, sanitizeCsvFilename } from "@/domain/csv";

describe("csv helpers", () => {
  it("quotes commas, quotes, CR, and LF", () => {
    expect(escapeCsvCell('a, "b"')).toBe('"a, ""b"""');
    expect(escapeCsvCell("line1\rline2")).toBe('"line1\rline2"');
    expect(escapeCsvCell("line1\nline2")).toBe('"line1\nline2"');
  });

  it("neutralizes spreadsheet formula injection while preserving plain numbers", () => {
    expect(escapeCsvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell("+1+1")).toBe("'+1+1");
    expect(escapeCsvCell("-1+1")).toBe("'-1+1");
    expect(escapeCsvCell("@cmd")).toBe("'@cmd");
    expect(escapeCsvCell("\tleading")).toBe("'\tleading");
    expect(escapeCsvCell(-5)).toBe("-5");
    expect(escapeCsvCell("-12.5")).toBe("-12.5");
    expect(escapeCsvCell(0)).toBe("0");
    expect(escapeCsvCell(Number.NaN)).toBe("");
    expect(escapeCsvCell(null)).toBe("");
  });

  it("formats CSV with configurable BOM, line endings, and trailing newline", () => {
    expect(
      formatCsv(["A", "B"], [["1", "=2"]], {
        bom: true,
        lineEnding: "\r\n",
        trailingNewline: true,
      }),
    ).toBe("\uFEFFA,B\r\n1,'=2\r\n");

    expect(
      formatCsv(["A", "B"], [["1", "2"]], {
        bom: false,
        lineEnding: "\n",
        trailingNewline: false,
      }),
    ).toBe("A,B\n1,2");
  });

  it("sanitizes Content-Disposition filenames", () => {
    expect(
      sanitizeCsvFilename('Math\r\n; "101" / Alice\x00.csv', "fallback"),
    ).toBe("Math 101 Alice.csv");
    expect(sanitizeCsvFilename('///";\r\n', "gradebook")).toBe("gradebook.csv");
  });
});

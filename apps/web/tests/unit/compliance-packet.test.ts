import { describe, expect, it } from "vitest";
import {
  ALL_PACKET_SECTIONS,
  COMPLIANCE_PRESETS,
  DEFAULT_COMPLIANCE_PRESET_ID,
  DEFAULT_PACKET_SECTIONS,
  buildPacketQueryString,
  buildPacketSectionList,
  buildPacketZipFilename,
  getCompliancePreset,
  parsePacketSections,
  sanitizePacketFilename,
  serializePacketSections,
  type PacketSectionCounts,
} from "@/domain/compliance-packet";
import { crc32, createZipArchive } from "@/domain/zip";

type ParsedZipEntry = {
  name: string;
  flags: number;
  compressionMethod: number;
  crc: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
  data: Uint8Array;
};

function readZipArchive(archive: Uint8Array): {
  entries: ParsedZipEntry[];
  eocdOffset: number;
  entryCountOnDisk: number;
  totalEntries: number;
  centralDirSize: number;
  centralDirOffset: number;
} {
  const view = new DataView(archive.buffer, archive.byteOffset, archive.byteLength);
  const decoder = new TextDecoder();

  const eocdOffset = archive.byteLength - 22;
  expect(view.getUint32(eocdOffset, true)).toBe(0x06054b50);

  const entryCountOnDisk = view.getUint16(eocdOffset + 8, true);
  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const centralDirSize = view.getUint32(eocdOffset + 12, true);
  const centralDirOffset = view.getUint32(eocdOffset + 16, true);

  const entries: ParsedZipEntry[] = [];
  let cdCursor = centralDirOffset;

  for (let i = 0; i < totalEntries; i++) {
    expect(view.getUint32(cdCursor, true)).toBe(0x02014b50);
    const flags = view.getUint16(cdCursor + 8, true);
    const compressionMethod = view.getUint16(cdCursor + 10, true);
    const crc = view.getUint32(cdCursor + 16, true);
    const compressedSize = view.getUint32(cdCursor + 20, true);
    const uncompressedSize = view.getUint32(cdCursor + 24, true);
    const nameLen = view.getUint16(cdCursor + 28, true);
    const extraLen = view.getUint16(cdCursor + 30, true);
    const commentLen = view.getUint16(cdCursor + 32, true);
    const localHeaderOffset = view.getUint32(cdCursor + 42, true);
    const cdName = decoder.decode(archive.subarray(cdCursor + 46, cdCursor + 46 + nameLen));
    cdCursor += 46 + nameLen + extraLen + commentLen;

    expect(view.getUint32(localHeaderOffset, true)).toBe(0x04034b50);
    expect(view.getUint16(localHeaderOffset + 6, true)).toBe(flags);
    expect(view.getUint16(localHeaderOffset + 8, true)).toBe(compressionMethod);
    expect(view.getUint32(localHeaderOffset + 14, true)).toBe(crc);
    expect(view.getUint32(localHeaderOffset + 18, true)).toBe(compressedSize);
    expect(view.getUint32(localHeaderOffset + 22, true)).toBe(uncompressedSize);
    const localNameLen = view.getUint16(localHeaderOffset + 26, true);
    const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const localName = decoder.decode(
      archive.subarray(localHeaderOffset + 30, localHeaderOffset + 30 + localNameLen),
    );
    expect(localName).toBe(cdName);

    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const data = archive.slice(dataStart, dataStart + uncompressedSize);

    entries.push({
      name: cdName,
      flags,
      compressionMethod,
      crc,
      compressedSize,
      uncompressedSize,
      localHeaderOffset,
      data,
    });
  }

  expect(cdCursor).toBe(eocdOffset);

  return {
    entries,
    eocdOffset,
    entryCountOnDisk,
    totalEntries,
    centralDirSize,
    centralDirOffset,
  };
}

const BASE_COUNTS: PacketSectionCounts = {
  attendanceDays: 180,
  attendanceTargetDays: 180,
  instructionalHours: 912.5,
  transcriptCourseCount: 6,
  readingBooks: 22,
  readingPages: 4120,
  tripCount: 4,
  tripHours: 14.5,
  activityCount: 3,
  verifiedServiceHours: 18.0,
  honorsCount: 2,
  selectedSampleCount: 3,
  uploadedSampleCount: 2,
  loiFiled: true,
  evaluationDone: false,
};

describe("compliance presets", () => {
  it("defines unique presets with valid day requirements", () => {
    const ids = COMPLIANCE_PRESETS.map((p) => p.id);
    expect(new Set(ids).size).toBe(COMPLIANCE_PRESETS.length);
    expect(ids).toContain(DEFAULT_COMPLIANCE_PRESET_ID);
    expect(ids).toEqual([
      "alabama-church",
      "alabama-tutor",
      "florida",
      "virginia",
      "new-york",
      "texas",
      "custom",
    ]);
    for (const preset of COMPLIANCE_PRESETS) {
      expect(preset.requiredDays).toBeGreaterThan(0);
      expect(preset.label.length).toBeGreaterThan(0);
    }
  });

  it("returns matching presets and falls back to the first preset for unknown values", () => {
    expect(getCompliancePreset("new-york")).toMatchObject({
      id: "new-york",
      requiredDays: 180,
      requiredHours: 990,
      loiRequired: true,
    });
    expect(getCompliancePreset("texas")).toMatchObject({
      id: "texas",
      requiredDays: 175,
      requiredHours: null,
      loiRequired: false,
    });
    expect(getCompliancePreset("unknown-state")).toBe(COMPLIANCE_PRESETS[0]);
    expect(getCompliancePreset(null)).toBe(COMPLIANCE_PRESETS[0]);
    expect(getCompliancePreset(undefined)).toBe(COMPLIANCE_PRESETS[0]);
    expect(getCompliancePreset("")).toBe(COMPLIANCE_PRESETS[0]);
  });
});

describe("packet section parsing and serialization", () => {
  it("parses valid sections, trims whitespace, and deduplicates", () => {
    expect(parsePacketSections(" cover, transcript , invalid , cover, checklist ")).toEqual([
      "cover",
      "transcript",
      "checklist",
    ]);
  });

  it("falls back to default sections when raw input is missing or completely invalid", () => {
    expect(parsePacketSections(null)).toEqual(DEFAULT_PACKET_SECTIONS);
    expect(parsePacketSections(undefined)).toEqual(DEFAULT_PACKET_SECTIONS);
    expect(parsePacketSections("")).toEqual(DEFAULT_PACKET_SECTIONS);
    expect(parsePacketSections("bogus,nope")).toEqual(DEFAULT_PACKET_SECTIONS);
    expect(parsePacketSections(null)).not.toBe(DEFAULT_PACKET_SECTIONS);
  });

  it("serializes sections in canonical order", () => {
    expect(serializePacketSections(["checklist", "reading", "cover"])).toBe(
      "cover,reading,checklist",
    );
    expect(serializePacketSections(ALL_PACKET_SECTIONS)).toBe(
      "cover,attendance,transcript,reading,trips_service,portfolio,checklist",
    );
    expect(serializePacketSections([])).toBe("");
  });
});

describe("buildPacketSectionList", () => {
  it("calculates page estimates, ready counts, and status labels", () => {
    const result = buildPacketSectionList(BASE_COUNTS, ALL_PACKET_SECTIONS);
    const byKey = new Map(result.sections.map((s) => [s.key, s]));

    expect(byKey.get("cover")?.estimatedPages).toBe(1);
    expect(byKey.get("attendance")?.estimatedPages).toBe(6); // ceil(180 / 35)
    expect(byKey.get("transcript")?.estimatedPages).toBe(1); // 6 <= 12
    expect(byKey.get("reading")?.estimatedPages).toBe(2); // ceil(22 / 20)
    expect(byKey.get("trips_service")?.estimatedPages).toBe(1); // 9 <= 18
    expect(byKey.get("portfolio")?.estimatedPages).toBe(3);
    expect(byKey.get("checklist")?.estimatedPages).toBe(1);

    expect(result.includedCount).toBe(7);
    expect(result.totalEstimatedPages).toBe(1 + 6 + 1 + 2 + 1 + 3 + 1);
    expect(result.readyCount).toBe(6); // checklist has evaluationDone = false
    expect(byKey.get("checklist")?.statusLabel).toBe("Pending");
  });

  it("handles empty counts and threshold crossings for multi-page sections", () => {
    const empty = buildPacketSectionList(
      {
        ...BASE_COUNTS,
        attendanceDays: 0,
        transcriptCourseCount: 0,
        readingBooks: 0,
        readingPages: 0,
        tripCount: 0,
        activityCount: 0,
        honorsCount: 0,
        selectedSampleCount: 0,
        uploadedSampleCount: 0,
        loiFiled: false,
        evaluationDone: false,
      },
      ALL_PACKET_SECTIONS,
    );
    const emptyByKey = new Map(empty.sections.map((s) => [s.key, s]));

    expect(empty.readyCount).toBe(1); // cover is always ready
    expect(empty.totalEstimatedPages).toBe(7); // minimum 1 page per section
    expect(emptyByKey.get("attendance")?.statusLabel).toBe("Empty");
    expect(emptyByKey.get("transcript")?.statusLabel).toBe("Pending");
    expect(emptyByKey.get("reading")?.statusLabel).toBe("Empty");
    expect(emptyByKey.get("trips_service")?.statusLabel).toBe("Empty");
    expect(emptyByKey.get("portfolio")?.statusLabel).toBe("Optional");
    expect(emptyByKey.get("checklist")?.statusLabel).toBe("Pending");

    const large = buildPacketSectionList(
      {
        ...BASE_COUNTS,
        transcriptCourseCount: 13,
        tripCount: 10,
        activityCount: 5,
        honorsCount: 4,
        loiFiled: true,
        evaluationDone: true,
      },
      ALL_PACKET_SECTIONS,
    );
    const largeByKey = new Map(large.sections.map((s) => [s.key, s]));
    expect(largeByKey.get("transcript")?.estimatedPages).toBe(2);
    expect(largeByKey.get("trips_service")?.estimatedPages).toBe(2);
    expect(largeByKey.get("checklist")?.ready).toBe(true);
    expect(largeByKey.get("checklist")?.statusLabel).toBe("Ready");
  });

  it("dynamically renumbers TOC entries and start pages when sections are toggled", () => {
    const full = buildPacketSectionList(BASE_COUNTS, [
      "cover",
      "attendance",
      "transcript",
      "reading",
      "portfolio",
    ]);
    expect(full.includedCount).toBe(5);
    expect(full.totalEstimatedPages).toBe(1 + 6 + 1 + 2 + 3);
    expect(full.tocEntries).toEqual([
      { number: 1, title: "Attendance Ledger (180 days)", startPage: 2 },
      { number: 2, title: "Course Grades & Transcript (6)", startPage: 8 },
      { number: 3, title: "Literature & Reading Log (22 titles)", startPage: 9 },
      { number: 4, title: "Selected Portfolio Work Samples (3)", startPage: 11 },
    ]);

    const toggled = buildPacketSectionList(BASE_COUNTS, [
      "cover",
      "transcript",
      "checklist",
    ]);
    expect(toggled.includedCount).toBe(3);
    expect(toggled.readyCount).toBe(2);
    expect(toggled.totalEstimatedPages).toBe(3);
    expect(toggled.tocEntries).toEqual([
      { number: 1, title: "Course Grades & Transcript (6)", startPage: 2 },
      { number: 2, title: "State Compliance Filing Checklist", startPage: 3 },
    ]);
  });
});

describe("packet filename and query helpers", () => {
  it("sanitizes filenames with fallbacks and max length", () => {
    expect(sanitizePacketFilename("  Jane Doe / Grade 8!!  ")).toBe("Jane_Doe_Grade_8");
    expect(sanitizePacketFilename("a__b---c.pdf")).toBe("a_b---c.pdf");
    expect(sanitizePacketFilename("!!!")).toBe("item");
    expect(sanitizePacketFilename("   ", "fallback")).toBe("fallback");
    expect(sanitizePacketFilename("x".repeat(120)).length).toBe(80);
  });

  it("builds lowercase compliance packet zip filenames", () => {
    expect(buildPacketZipFilename("Jane Doe", "2026-2027")).toBe(
      "compliance-packet-jane_doe-2026-2027.zip",
    );
    expect(buildPacketZipFilename("!!!", "///")).toBe(
      "compliance-packet-student-year.zip",
    );
  });

  it("builds query strings omitting defaults and empty parameters", () => {
    expect(buildPacketQueryString({})).toBe("");
    expect(
      buildPacketQueryString({
        preset: DEFAULT_COMPLIANCE_PRESET_ID,
        targetDays: 0,
        excludedSampleIds: [],
      }),
    ).toBe("");

    const qs = buildPacketQueryString({
      studentId: "stu-1",
      schoolYearId: "yr-2026",
      preset: "florida",
      sections: ["portfolio", "cover"],
      targetDays: 180.4,
      loiFiled: true,
      loiDate: "2026-08-15",
      evaluationDone: true,
      evaluationDue: "2027-06-01",
      excludedSampleIds: ["s1", "s2"],
    });
    const params = new URLSearchParams(qs.slice(1));
    expect(qs.startsWith("?")).toBe(true);
    expect(params.get("student")).toBe("stu-1");
    expect(params.get("year")).toBe("yr-2026");
    expect(params.get("preset")).toBe("florida");
    expect(params.get("sections")).toBe("cover,portfolio");
    expect(params.get("targetDays")).toBe("180");
    expect(params.get("loiFiled")).toBe("1");
    expect(params.get("loiDate")).toBe("2026-08-15");
    expect(params.get("evalDone")).toBe("1");
    expect(params.get("evalDue")).toBe("2027-06-01");
    expect(params.get("exclude")).toBe("s1,s2");
  });
});

describe("crc32", () => {
  it("matches the standard IEEE 802.3 test vector", () => {
    const input = new TextEncoder().encode("123456789");
    expect(crc32(input)).toBe(0xcbf43926);
  });

  it("returns 0 for empty input and always returns an unsigned 32-bit integer", () => {
    expect(crc32(new Uint8Array(0))).toBe(0);
    const val = crc32(new Uint8Array([0xff, 0x00, 0xaa, 0x55]));
    expect(val).toBeGreaterThanOrEqual(0);
    expect(val).toBeLessThanOrEqual(0xffffffff);
  });
});

describe("createZipArchive", () => {
  it("produces a valid empty ZIP archive with EOCD signature", () => {
    const archive = createZipArchive([]);
    expect(archive.byteLength).toBe(22);
    expect(Array.from(archive.slice(0, 4))).toEqual([0x50, 0x4b, 0x05, 0x06]);
    const parsed = readZipArchive(archive);
    expect(parsed.entryCountOnDisk).toBe(0);
    expect(parsed.totalEntries).toBe(0);
    expect(parsed.centralDirSize).toBe(0);
    expect(parsed.centralDirOffset).toBe(0);
  });

  it("writes valid PK headers and round-trips string and binary entries", () => {
    const binaryPayload = new Uint8Array(256);
    for (let i = 0; i < 256; i++) binaryPayload[i] = i;
    const textPayload = "Homeschool Town Compliance Packet — résumé & naïve";

    const archive = createZipArchive([
      { name: "summary.txt", data: textPayload },
      { name: "portfolio/résumé-sample.bin", data: binaryPayload },
    ]);

    expect(Array.from(archive.slice(0, 4))).toEqual([0x50, 0x4b, 0x03, 0x04]);

    const parsed = readZipArchive(archive);
    expect(parsed.entryCountOnDisk).toBe(2);
    expect(parsed.totalEntries).toBe(2);
    expect(parsed.centralDirOffset + parsed.centralDirSize).toBe(parsed.eocdOffset);

    expect(Array.from(archive.slice(parsed.centralDirOffset, parsed.centralDirOffset + 4))).toEqual([
      0x50, 0x4b, 0x01, 0x02,
    ]);
    expect(Array.from(archive.slice(parsed.eocdOffset, parsed.eocdOffset + 4))).toEqual([
      0x50, 0x4b, 0x05, 0x06,
    ]);

    const [textEntry, binEntry] = parsed.entries;
    expect(textEntry.name).toBe("summary.txt");
    expect(textEntry.flags).toBe(0x0800);
    expect(textEntry.compressionMethod).toBe(0);
    expect(new TextDecoder().decode(textEntry.data)).toBe(textPayload);
    expect(textEntry.crc).toBe(crc32(new TextEncoder().encode(textPayload)));

    expect(binEntry.name).toBe("portfolio/résumé-sample.bin");
    expect(binEntry.flags).toBe(0x0800);
    expect(binEntry.compressionMethod).toBe(0);
    expect(binEntry.data).toEqual(binaryPayload);
    expect(binEntry.crc).toBe(crc32(binaryPayload));
  });

  it("normalizes path separators and prevents zip-slip entries", () => {
    const archive = createZipArchive([
      { name: "/../../etc/passwd", data: "nope" },
      { name: "folder\\..\\sub\\.\\report.txt", data: "ok" },
      { name: "///..//./", data: "empty" },
    ]);

    const parsed = readZipArchive(archive);
    expect(parsed.entries.map((e) => e.name)).toEqual([
      "etc/passwd",
      "folder/sub/report.txt",
      "file",
    ]);
    for (const entry of parsed.entries) {
      expect(entry.name.startsWith("/")).toBe(false);
      expect(entry.name).not.toContain("\\");
      expect(entry.name.split("/")).not.toContain("..");
    }
  });
});

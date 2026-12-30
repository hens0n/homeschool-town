export type CompliancePresetId =
  | "alabama-church"
  | "alabama-tutor"
  | "florida"
  | "texas"
  | "virginia"
  | "new-york"
  | "custom";

export type CompliancePreset = {
  id: CompliancePresetId;
  label: string;
  shortLabel: string;
  requiredDays: number;
  requiredHours: number | null;
  loiRequired: boolean;
  loiNote: string;
  evaluationNote: string;
  description: string;
};

export const COMPLIANCE_PRESETS: CompliancePreset[] = [
  {
    id: "alabama-church",
    label: "Alabama · Option A (Church School)",
    shortLabel: "Alabama Option A",
    requiredDays: 180,
    requiredHours: null,
    loiRequired: false,
    loiNote: "Church school enrollment form",
    evaluationNote: "Attendance register maintained by parent",
    description: "Church school enrollment with attendance ledger and core academic records.",
  },
  {
    id: "alabama-tutor",
    label: "Alabama · Option B (Private Tutor)",
    shortLabel: "Alabama Option B",
    requiredDays: 140,
    requiredHours: 420,
    loiRequired: true,
    loiNote: "Superintendent notification",
    evaluationNote: "3 hrs/day instruction across core subjects",
    description: "Certified tutor option requiring 140 days and documented subject hours.",
  },
  {
    id: "florida",
    label: "Florida · Home Education",
    shortLabel: "Florida",
    requiredDays: 180,
    requiredHours: null,
    loiRequired: true,
    loiNote: "Notice of Intent within 30 days",
    evaluationNote: "Annual evaluation or portfolio review",
    description: "Contemporaneous activity log, portfolio samples, and annual evaluation.",
  },
  {
    id: "virginia",
    label: "Virginia · Notice of Intent",
    shortLabel: "Virginia",
    requiredDays: 180,
    requiredHours: null,
    loiRequired: true,
    loiNote: "Notice of Intent due Aug 15",
    evaluationNote: "Evidence of progress due Aug 1",
    description: "Annual NOI filing plus standardized test or portfolio evaluation.",
  },
  {
    id: "new-york",
    label: "New York · IHIP & Quarterly",
    shortLabel: "New York",
    requiredDays: 180,
    requiredHours: 990,
    loiRequired: true,
    loiNote: "Letter of Intent due Jul 1",
    evaluationNote: "Quarterly reports + annual assessment",
    description: "High-documentation track with hour targets, quarterly logs, and assessment.",
  },
  {
    id: "texas",
    label: "Texas · Private School Exemption",
    shortLabel: "Texas",
    requiredDays: 175,
    requiredHours: null,
    loiRequired: false,
    loiNote: "No state filing required",
    evaluationNote: "Internal family transcript & portfolio",
    description: "Covers reading, spelling, grammar, math, and good citizenship.",
  },
  {
    id: "custom",
    label: "Custom Family Requirements",
    shortLabel: "Custom",
    requiredDays: 180,
    requiredHours: null,
    loiRequired: false,
    loiNote: "Optional filing note",
    evaluationNote: "Optional evaluation note",
    description: "Set your own school day, instructional hour, and filing checklist targets.",
  },
];

export const DEFAULT_COMPLIANCE_PRESET_ID: CompliancePresetId = "alabama-church";

export function getCompliancePreset(id: string | null | undefined): CompliancePreset {
  return (
    COMPLIANCE_PRESETS.find((preset) => preset.id === id) ??
    COMPLIANCE_PRESETS[0]
  );
}

export type PacketSectionKey =
  | "cover"
  | "attendance"
  | "transcript"
  | "reading"
  | "trips_service"
  | "portfolio"
  | "checklist";

export const ALL_PACKET_SECTIONS: PacketSectionKey[] = [
  "cover",
  "attendance",
  "transcript",
  "reading",
  "trips_service",
  "portfolio",
  "checklist",
];

export const DEFAULT_PACKET_SECTIONS: PacketSectionKey[] = [
  "cover",
  "attendance",
  "transcript",
  "reading",
  "trips_service",
  "portfolio",
];

export function parsePacketSections(raw: string | null | undefined): PacketSectionKey[] {
  if (!raw) return [...DEFAULT_PACKET_SECTIONS];
  const valid = new Set<string>(ALL_PACKET_SECTIONS);
  const parsed = raw
    .split(",")
    .map((s) => s.trim())
    .filter((s): s is PacketSectionKey => valid.has(s));
  return parsed.length > 0 ? [...new Set(parsed)] : [...DEFAULT_PACKET_SECTIONS];
}

export function serializePacketSections(sections: ReadonlyArray<PacketSectionKey>): string {
  const ordered = ALL_PACKET_SECTIONS.filter((k) => sections.includes(k));
  return ordered.join(",");
}

export type PacketSectionMeta = {
  key: PacketSectionKey;
  title: string;
  description: string;
  estimatedPages: number;
  ready: boolean;
  statusLabel: string;
  tocLabel: string;
};

export type PacketSectionCounts = {
  attendanceDays: number;
  attendanceTargetDays: number;
  instructionalHours: number;
  transcriptCourseCount: number;
  readingBooks: number;
  readingPages: number;
  tripCount: number;
  tripHours: number;
  activityCount: number;
  verifiedServiceHours: number;
  honorsCount: number;
  selectedSampleCount: number;
  uploadedSampleCount: number;
  loiFiled: boolean;
  evaluationDone: boolean;
};

export function buildPacketSectionList(
  counts: PacketSectionCounts,
  selectedSections: ReadonlyArray<PacketSectionKey>,
): {
  sections: PacketSectionMeta[];
  totalEstimatedPages: number;
  readyCount: number;
  includedCount: number;
  tocEntries: Array<{ number: number; title: string; startPage: number }>;
} {
  const attendancePages = Math.max(1, Math.ceil(counts.attendanceDays / 35) || 1);
  const readingPages = Math.max(1, Math.ceil(counts.readingBooks / 20) || 1);
  const portfolioPages = Math.max(1, counts.selectedSampleCount);

  const sections: PacketSectionMeta[] = [
    {
      key: "cover",
      title: "Cover Page & Student Info",
      description: "School identity, state preset, year summary, and signature block",
      estimatedPages: 1,
      ready: true,
      statusLabel: "Ready",
      tocLabel: "Cover Page & Student Profile",
    },
    {
      key: "attendance",
      title: "Attendance Ledger & Summary",
      description: `${counts.attendanceDays} / ${counts.attendanceTargetDays} days · ${counts.instructionalHours.toFixed(1)} instructional hrs`,
      estimatedPages: attendancePages,
      ready: counts.attendanceDays > 0,
      statusLabel: counts.attendanceDays > 0 ? "Ready" : "Empty",
      tocLabel: `Attendance Ledger (${counts.attendanceDays} days)`,
    },
    {
      key: "transcript",
      title: "Official Grades & Transcript",
      description: `${counts.transcriptCourseCount} ${counts.transcriptCourseCount === 1 ? "course" : "courses"} recorded with grades & credits`,
      estimatedPages: counts.transcriptCourseCount > 12 ? 2 : 1,
      ready: counts.transcriptCourseCount > 0,
      statusLabel: counts.transcriptCourseCount > 0 ? "Ready" : "Pending",
      tocLabel: `Course Grades & Transcript (${counts.transcriptCourseCount})`,
    },
    {
      key: "reading",
      title: "Reading Log & Literature List",
      description: `${counts.readingBooks} ${counts.readingBooks === 1 ? "book" : "books"} · ${counts.readingPages.toLocaleString()} pages finished`,
      estimatedPages: readingPages,
      ready: counts.readingBooks > 0,
      statusLabel: counts.readingBooks > 0 ? "Ready" : "Empty",
      tocLabel: `Literature & Reading Log (${counts.readingBooks} titles)`,
    },
    {
      key: "trips_service",
      title: "Field Trips, Service & Honors",
      description: `${counts.tripCount} trips (${counts.tripHours.toFixed(1)}h) · ${counts.verifiedServiceHours.toFixed(1)}h verified service · ${counts.honorsCount} honors`,
      estimatedPages:
        counts.tripCount + counts.activityCount + counts.honorsCount > 18 ? 2 : 1,
      ready: counts.tripCount + counts.activityCount + counts.honorsCount > 0,
      statusLabel:
        counts.tripCount + counts.activityCount + counts.honorsCount > 0
          ? "Ready"
          : "Empty",
      tocLabel: "Field Trips, Service Hours & Honors",
    },
    {
      key: "portfolio",
      title: "Portfolio Work Samples",
      description: `${counts.selectedSampleCount} selected (${counts.uploadedSampleCount} uploaded ${counts.uploadedSampleCount === 1 ? "file" : "files"} included in ZIP)`,
      estimatedPages: portfolioPages,
      ready: counts.selectedSampleCount > 0,
      statusLabel: counts.selectedSampleCount > 0 ? "Ready" : "Optional",
      tocLabel: `Selected Portfolio Work Samples (${counts.selectedSampleCount})`,
    },
    {
      key: "checklist",
      title: "Compliance Filing Checklist",
      description: `${counts.loiFiled ? "LOI filed" : "LOI pending"} · ${counts.evaluationDone ? "Evaluation complete" : "Evaluation pending"}`,
      estimatedPages: 1,
      ready: counts.loiFiled && counts.evaluationDone,
      statusLabel: counts.loiFiled && counts.evaluationDone ? "Ready" : "Pending",
      tocLabel: "State Compliance Filing Checklist",
    },
  ];

  const included = sections.filter((s) => selectedSections.includes(s.key));
  let cursorPage = 1;
  const tocEntries: Array<{ number: number; title: string; startPage: number }> = [];
  for (const s of included) {
    if (s.key !== "cover") {
      tocEntries.push({
        number: tocEntries.length + 1,
        title: s.tocLabel,
        startPage: cursorPage,
      });
    }
    cursorPage += s.estimatedPages;
  }

  return {
    sections,
    totalEstimatedPages: included.reduce((sum, s) => sum + s.estimatedPages, 0),
    readyCount: included.filter((s) => s.ready).length,
    includedCount: included.length,
    tocEntries,
  };
}

export function sanitizePacketFilename(raw: string, fallback = "item"): string {
  const cleaned = raw
    .trim()
    .replaceAll(/[^a-zA-Z0-9._-]+/g, "_")
    .replaceAll(/_+/g, "_")
    .replaceAll(/^_+|_+$/g, "")
    .slice(0, 80);
  return cleaned || fallback;
}

export function buildPacketZipFilename(
  studentName: string,
  schoolYearName: string,
): string {
  const s = sanitizePacketFilename(studentName, "student").toLowerCase();
  const y = sanitizePacketFilename(schoolYearName, "year").toLowerCase();
  return `compliance-packet-${s}-${y}.zip`;
}

export function buildPacketQueryString(params: {
  studentId?: string | null;
  schoolYearId?: string | null;
  preset?: CompliancePresetId;
  sections?: ReadonlyArray<PacketSectionKey>;
  targetDays?: number | null;
  loiFiled?: boolean;
  loiDate?: string;
  evaluationDone?: boolean;
  evaluationDue?: string;
  excludedSampleIds?: ReadonlyArray<string>;
}): string {
  const q = new URLSearchParams();
  if (params.studentId) q.set("student", params.studentId);
  if (params.schoolYearId) q.set("year", params.schoolYearId);
  if (params.preset && params.preset !== DEFAULT_COMPLIANCE_PRESET_ID) {
    q.set("preset", params.preset);
  }
  if (params.sections) {
    q.set("sections", serializePacketSections(params.sections));
  }
  if (params.targetDays != null && params.targetDays > 0) {
    q.set("targetDays", String(Math.round(params.targetDays)));
  }
  if (params.loiFiled) q.set("loiFiled", "1");
  if (params.loiDate) q.set("loiDate", params.loiDate);
  if (params.evaluationDone) q.set("evalDone", "1");
  if (params.evaluationDue) q.set("evalDue", params.evaluationDue);
  if (params.excludedSampleIds && params.excludedSampleIds.length > 0) {
    q.set("exclude", params.excludedSampleIds.join(","));
  }
  const str = q.toString();
  return str ? `?${str}` : "";
}

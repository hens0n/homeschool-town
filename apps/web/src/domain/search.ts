export type SearchEntityKind =
  | "course"
  | "lesson"
  | "assignment"
  | "note"
  | "reading"
  | "portfolio"
  | "budget"
  | "student"
  | "action";

export type SearchResultItem = {
  id: string;
  kind: SearchEntityKind;
  title: string;
  subtitle: string;
  href: string;
  badge: string;
};

export type SearchResultGroup = {
  key: string;
  label: string;
  items: SearchResultItem[];
};

export type SearchApiResponse = {
  query: string;
  results: SearchResultItem[];
  totalCount: number;
};

export const MIN_SEARCH_QUERY_LENGTH = 2;
export const MAX_SEARCH_QUERY_LENGTH = 80;
export const MAX_RESULTS_PER_KIND = 5;

export function normalizeSearchQuery(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw.replace(/\s+/g, " ").trim().slice(0, MAX_SEARCH_QUERY_LENGTH);
}

const PARENT_QUICK_ACTIONS: SearchResultItem[] = [
  {
    id: "action-log-attendance",
    kind: "action",
    title: "Log Attendance",
    subtitle: "Mark daily status and instructional minutes",
    href: "/attendance",
    badge: "Action",
  },
  {
    id: "action-add-assignment",
    kind: "action",
    title: "Add or Grade Assignments",
    subtitle: "Review submissions and manage coursework",
    href: "/assignments",
    badge: "Action",
  },
  {
    id: "action-open-planner",
    kind: "action",
    title: "High School Planner",
    subtitle: "4-year course plan, credits, and milestones",
    href: "/planner",
    badge: "Plan",
  },
  {
    id: "action-open-tests",
    kind: "action",
    title: "Standardized Tests & Co-op",
    subtitle: "SAT, ACT, AP scores, transfer credits, and evaluators",
    href: "/planner/tests",
    badge: "Plan",
  },
  {
    id: "action-open-transcript",
    kind: "action",
    title: "Official Transcript",
    subtitle: "View printable transcript and service hours",
    href: "/profile/transcript",
    badge: "Records",
  },
  {
    id: "action-open-logs",
    kind: "action",
    title: "Logs & Hours",
    subtitle: "Reading logs, field trips, activities, and honors",
    href: "/logs",
    badge: "Records",
  },
  {
    id: "action-open-packet",
    kind: "action",
    title: "Year-End Compliance Packet",
    subtitle: "Generate printable PDF packet or ZIP archive",
    href: "/records/packet",
    badge: "Records",
  },
  {
    id: "action-open-budget",
    kind: "action",
    title: "Curriculum Budget",
    subtitle: "Track spending, reimbursements, and renewals",
    href: "/budget",
    badge: "Records",
  },
  {
    id: "action-open-library",
    kind: "action",
    title: "eTextbook Library",
    subtitle: "Browse and assign digital books",
    href: "/etextbooks",
    badge: "Library",
  },
  {
    id: "action-open-reports",
    kind: "action",
    title: "Progress Reports",
    subtitle: "Date-range reports and CSV exports",
    href: "/reports",
    badge: "Reports",
  },
];

const STUDENT_QUICK_ACTIONS: SearchResultItem[] = [
  {
    id: "action-student-today",
    kind: "action",
    title: "Open Today's Checklist",
    subtitle: "Daily routine, lessons, and reading progress",
    href: "/student/today",
    badge: "Today",
  },
  {
    id: "action-student-assignments",
    kind: "action",
    title: "My Assignments",
    subtitle: "Check ready assessments and upcoming work",
    href: "/student/assignments",
    badge: "Work",
  },
  {
    id: "action-student-library",
    kind: "action",
    title: "eTextbook Library",
    subtitle: "Open assigned books and bookmarks",
    href: "/etextbooks",
    badge: "Library",
  },
  {
    id: "action-student-notes",
    kind: "action",
    title: "Study Notes",
    subtitle: "Search, add, and print tagged notes",
    href: "/student/notes",
    badge: "Notes",
  },
  {
    id: "action-student-logs",
    kind: "action",
    title: "Reading & Activity Logs",
    subtitle: "View books finished and volunteer hours",
    href: "/logs",
    badge: "Logs",
  },
];

export function getQuickActionsForRole(
  role: "parent" | "student",
): SearchResultItem[] {
  return role === "parent" ? PARENT_QUICK_ACTIONS : STUDENT_QUICK_ACTIONS;
}

export function filterQuickActions(
  role: "parent" | "student",
  query: string,
): SearchResultItem[] {
  const normalized = normalizeSearchQuery(query).toLowerCase();
  const actions = getQuickActionsForRole(role);
  if (!normalized) return actions;
  return actions.filter(
    (action) =>
      action.title.toLowerCase().includes(normalized) ||
      action.subtitle.toLowerCase().includes(normalized) ||
      action.badge.toLowerCase().includes(normalized),
  );
}

const GROUP_META: Record<SearchEntityKind, { key: string; label: string; order: number }> = {
  action: { key: "actions", label: "Quick Actions", order: 0 },
  course: { key: "courses", label: "Courses", order: 1 },
  lesson: { key: "lessons", label: "Lessons & Assignments", order: 2 },
  assignment: { key: "lessons", label: "Lessons & Assignments", order: 2 },
  note: { key: "records", label: "Notes, Reading & Records", order: 3 },
  reading: { key: "records", label: "Notes, Reading & Records", order: 3 },
  portfolio: { key: "records", label: "Notes, Reading & Records", order: 3 },
  budget: { key: "budget", label: "Budget & Licenses", order: 4 },
  student: { key: "students", label: "Students", order: 5 },
};

export function groupSearchResults(
  items: ReadonlyArray<SearchResultItem>,
): SearchResultGroup[] {
  const groups = new Map<string, { label: string; order: number; items: SearchResultItem[] }>();

  for (const item of items) {
    const meta = GROUP_META[item.kind];
    const existing = groups.get(meta.key);
    if (existing) {
      existing.items.push(item);
    } else {
      groups.set(meta.key, {
        label: meta.label,
        order: meta.order,
        items: [item],
      });
    }
  }

  return [...groups.entries()]
    .sort((a, b) => a[1].order - b[1].order)
    .map(([key, value]) => ({
      key,
      label: value.label,
      items: value.items,
    }));
}

export function appendStudentFilterToHref(
  href: string,
  studentId?: string | null,
): string {
  if (!studentId || href.includes("?")) return href;
  return `${href}?student=${encodeURIComponent(studentId)}`;
}

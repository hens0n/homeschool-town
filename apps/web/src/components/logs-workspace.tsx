"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { HonorsTab } from "@/components/logs/honors-tab";
import {
  EXTRACURRICULAR_CATEGORIES,
  extracurricularCategoryLabel,
  type ExtracurricularCategory,
} from "@/domain/records";
import {
  ACTIVITY_GRADE_LEVELS,
  serviceLogHref,
} from "@/domain/transcript-activities";
import type { ActivityLogDto, StudentHonorDto } from "@/server/logs";
import {
  addExtracurricularAction,
  addFieldTripAction,
  addReadingLogAction,
  deleteExtracurricularAction,
  deleteFieldTripAction,
  deleteReadingLogAction,
  toggleExtracurricularTranscriptAction,
  toggleExtracurricularVerifiedAction,
  updateExtracurricularAction,
} from "@/server/logs-actions";

export type LogsTabKey = "reading" | "trips" | "activities" | "honors";

type Props = {
  role: "parent" | "student";
  householdName: string;
  todayISO: string;
  initialTab?: LogsTabKey;
  students: Array<{ id: string; name: string }>;
  selectedStudentId: string | null;
  reading: Array<{
    id: string;
    studentName: string;
    title: string;
    author: string | null;
    pages: number;
    minutesRead: number;
    dateFinished: string;
    rating: number | null;
    notes: string | null;
  }>;
  readingSummary: { totalBooks: number; totalPages: number; totalHours: number };
  trips: Array<{
    id: string;
    studentName: string;
    title: string;
    location: string | null;
    tripDate: string;
    hours: number;
    subjectTag: string | null;
    notes: string | null;
  }>;
  activities: ActivityLogDto[];
  honors: StudentHonorDto[];
  activitySummary: {
    totalHours: number;
    volunteerHours: number;
    verifiedVolunteerHours: number;
    serviceHoursTarget: number | null;
  };
};

export function LogsWorkspace({
  role,
  householdName,
  todayISO,
  initialTab = "reading",
  students,
  selectedStudentId,
  reading,
  readingSummary,
  trips,
  activities,
  honors,
  activitySummary,
}: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<LogsTabKey>(initialTab);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const defaultStudent = selectedStudentId ?? students[0]?.id ?? "";

  // Reading form
  const [rStudent, setRStudent] = useState(defaultStudent);
  const [rTitle, setRTitle] = useState("");
  const [rAuthor, setRAuthor] = useState("");
  const [rPages, setRPages] = useState("0");
  const [rMinutes, setRMinutes] = useState("30");
  const [rDate, setRDate] = useState(todayISO);
  const [rRating, setRRating] = useState("5");

  // Field trip form
  const [tStudent, setTStudent] = useState("");
  const [tTitle, setTTitle] = useState("");
  const [tLocation, setTLocation] = useState("");
  const [tDate, setTDate] = useState(todayISO);
  const [tHours, setTHours] = useState("2");
  const [tSubject, setTSubject] = useState("");

  // Activity form (supports add + edit)
  const [editingActivityId, setEditingActivityId] = useState<string | null>(
    null,
  );
  const [aStudent, setAStudent] = useState(defaultStudent);
  const [aTitle, setATitle] = useState("");
  const [aCat, setACat] = useState<ExtracurricularCategory>("volunteer");
  const [aOrg, setAOrg] = useState("");
  const [aRole, setARole] = useState("");
  const [aGrade, setAGrade] = useState("9");
  const [aDate, setADate] = useState(todayISO);
  const [aHours, setAHours] = useState("2");
  const [aSupervisor, setASupervisor] = useState("");
  const [aContact, setAContact] = useState("");
  const [aVerified, setAVerified] = useState(false);
  const [aOnTranscript, setAOnTranscript] = useState(true);
  const [aNotes, setANotes] = useState("");

  function resetActivityForm() {
    setEditingActivityId(null);
    setATitle("");
    setAOrg("");
    setARole("");
    setAGrade("9");
    setADate(todayISO);
    setAHours("2");
    setASupervisor("");
    setAContact("");
    setAVerified(false);
    setAOnTranscript(true);
    setANotes("");
    setError(null);
  }

  function startEditActivity(item: ActivityLogDto) {
    setError(null);
    setEditingActivityId(item.id);
    setAStudent(item.studentUserId);
    setATitle(item.activity);
    setACat(item.category);
    setAOrg(item.organization ?? "");
    setARole(item.positionRole ?? "");
    setAGrade(item.gradeLevel != null ? String(item.gradeLevel) : "");
    setADate(item.activityDate);
    setAHours(String(item.hours));
    setASupervisor(item.supervisorName ?? "");
    setAContact(item.supervisorContact ?? "");
    setAVerified(item.verified);
    setAOnTranscript(item.includeOnTranscript);
    setANotes(item.notes ?? "");
  }

  function submitReading(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await addReadingLogAction({
        studentUserId: role === "parent" ? rStudent : undefined,
        title: rTitle,
        author: rAuthor || null,
        pages: Number.parseInt(rPages, 10) || 0,
        minutesRead: Number.parseInt(rMinutes, 10) || 0,
        dateFinished: rDate,
        rating: rRating ? Number.parseInt(rRating, 10) : null,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setRTitle("");
      setRAuthor("");
      router.refresh();
    });
  }

  function submitTrip(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await addFieldTripAction({
        studentUserId: role === "parent" ? tStudent || null : undefined,
        title: tTitle,
        location: tLocation || null,
        tripDate: tDate,
        hours: Number.parseFloat(tHours) || 0,
        subjectTag: tSubject || null,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setTTitle("");
      setTLocation("");
      setTSubject("");
      router.refresh();
    });
  }

  function submitActivity(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsedGrade = aGrade ? Number.parseInt(aGrade, 10) : null;
    const payload = {
      activity: aTitle,
      category: aCat,
      organization: aOrg || null,
      positionRole: aRole || null,
      gradeLevel: parsedGrade,
      supervisorName: aSupervisor || null,
      supervisorContact: aContact || null,
      verified: role === "parent" ? aVerified : undefined,
      includeOnTranscript: role === "parent" ? aOnTranscript : undefined,
      activityDate: aDate,
      hours: Number.parseFloat(aHours) || 0,
      notes: aNotes || null,
    };

    startTransition(async () => {
      const res = editingActivityId
        ? await updateExtracurricularAction({
            id: editingActivityId,
            ...payload,
          })
        : await addExtracurricularAction({
            studentUserId: role === "parent" ? aStudent : undefined,
            ...payload,
          });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      resetActivityForm();
      router.refresh();
    });
  }

  const serviceCsvHref = selectedStudentId
    ? `/logs/service-export?student=${selectedStudentId}&scope=volunteer`
    : "/logs/service-export?scope=volunteer";
  const allActivitiesCsvHref = selectedStudentId
    ? `/logs/service-export?student=${selectedStudentId}`
    : "/logs/service-export";
  const printableServiceUrl =
    role === "parent" && selectedStudentId
      ? serviceLogHref({
          studentId: selectedStudentId,
          schoolName: householdName,
        })
      : null;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="ui-card p-4">
          <div className="text-xs font-medium uppercase tracking-wider text-muted">
            Books Logged
          </div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">
            {readingSummary.totalBooks}
          </div>
          <div className="mt-1 text-xs text-muted">
            {readingSummary.totalPages} pages · {readingSummary.totalHours}h
          </div>
        </div>
        <div className="ui-card p-4">
          <div className="text-xs font-medium uppercase tracking-wider text-muted">
            Volunteer Hours
          </div>
          <div className="mt-1 text-2xl font-semibold tabular-nums text-success">
            {activitySummary.volunteerHours}h
            {activitySummary.serviceHoursTarget != null ? (
              <span className="text-sm font-normal text-muted">
                {" "}
                / {activitySummary.serviceHoursTarget}h
              </span>
            ) : null}
          </div>
          <div className="mt-1 text-xs text-muted">
            {activitySummary.verifiedVolunteerHours}h verified
          </div>
        </div>
        <div className="ui-card p-4">
          <div className="text-xs font-medium uppercase tracking-wider text-muted">
            Activity Hours
          </div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">
            {activitySummary.totalHours}h
          </div>
          <div className="mt-1 text-xs text-muted">
            {activities.length} entries · {trips.length} trips
          </div>
        </div>
        <div className="ui-card p-4">
          <div className="text-xs font-medium uppercase tracking-wider text-muted">
            Honors &amp; Awards
          </div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">
            {honors.length}
          </div>
          <div className="mt-1 text-xs text-muted">
            {honors.filter((h) => h.includeOnTranscript).length} on transcript
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap gap-1 rounded-lg bg-surface-muted p-1 text-xs">
          {(
            [
              { key: "reading", label: `Reading Log (${reading.length})` },
              { key: "trips", label: `Field Trips (${trips.length})` },
              {
                key: "activities",
                label: `Extracurriculars & Service (${activities.length})`,
              },
              { key: "honors", label: `Honors & Awards (${honors.length})` },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setError(null);
                setTab(item.key);
              }}
              className={
                tab === item.key
                  ? "rounded-md bg-surface px-3 py-1.5 font-semibold text-foreground shadow-xs"
                  : "rounded-md px-3 py-1.5 font-medium text-muted hover:text-foreground"
              }
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === "activities" ? (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <a
              href={serviceCsvHref}
              className="ui-btn-secondary px-2.5 py-1.5 font-medium"
            >
              Export Service CSV
            </a>
            <a
              href={allActivitiesCsvHref}
              className="ui-btn-secondary px-2.5 py-1.5 font-medium"
            >
              Export All CSV
            </a>
            {printableServiceUrl ? (
              <Link
                href={printableServiceUrl}
                className="ui-btn-primary px-2.5 py-1.5 font-medium"
              >
                Printable Service Log
              </Link>
            ) : null}
          </div>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="text-xs font-medium text-danger">
          {error}
        </p>
      ) : null}

      {tab === "reading" ? (
        <div className="space-y-4">
          <form onSubmit={submitReading} className="ui-card space-y-3 p-5">
            <h2 className="text-base font-semibold">Log Outside Reading</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {role === "parent" ? (
                <select
                  aria-label="Student"
                  value={rStudent}
                  onChange={(e) => setRStudent(e.target.value)}
                  className="ui-input"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              ) : null}
              <input
                type="text"
                required
                placeholder="Book title"
                value={rTitle}
                onChange={(e) => setRTitle(e.target.value)}
                className="ui-input"
              />
              <input
                type="text"
                placeholder="Author"
                value={rAuthor}
                onChange={(e) => setRAuthor(e.target.value)}
                className="ui-input"
              />
              <input
                type="number"
                min="0"
                placeholder="Pages"
                value={rPages}
                onChange={(e) => setRPages(e.target.value)}
                className="ui-input"
              />
              <input
                type="number"
                min="0"
                placeholder="Minutes read"
                value={rMinutes}
                onChange={(e) => setRMinutes(e.target.value)}
                className="ui-input"
              />
              <input
                type="date"
                value={rDate}
                onChange={(e) => setRDate(e.target.value)}
                className="ui-input"
              />
              <select
                aria-label="Rating"
                value={rRating}
                onChange={(e) => setRRating(e.target.value)}
                className="ui-input"
              >
                <option value="">No rating</option>
                <option value="5">5 / 5</option>
                <option value="4">4 / 5</option>
                <option value="3">3 / 5</option>
                <option value="2">2 / 5</option>
                <option value="1">1 / 5</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={isPending}
              className="ui-btn-primary h-9 px-4 text-sm font-medium"
            >
              Add Book
            </button>
          </form>

          <div className="ui-card divide-y divide-border">
            {reading.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted">
                No outside reading logged yet.
              </p>
            ) : (
              reading.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                >
                  <div>
                    <span className="font-medium">{item.title}</span>
                    {item.author ? (
                      <span className="text-muted"> by {item.author}</span>
                    ) : null}
                    <div className="text-xs text-muted">
                      {item.studentName} · {item.dateFinished} · {item.pages}{" "}
                      pages · {item.minutesRead}m
                      {item.rating ? ` · ${item.rating}/5` : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => {
                      startTransition(async () => {
                        await deleteReadingLogAction(item.id);
                        router.refresh();
                      });
                    }}
                    className="text-xs text-danger hover:underline"
                  >
                    Remove
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}

      {tab === "trips" ? (
        <div className="space-y-4">
          <form onSubmit={submitTrip} className="ui-card space-y-3 p-5">
            <h2 className="text-base font-semibold">Log Field Trip</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {role === "parent" ? (
                <select
                  aria-label="Student"
                  value={tStudent}
                  onChange={(e) => setTStudent(e.target.value)}
                  className="ui-input"
                >
                  <option value="">Whole Household</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              ) : null}
              <input
                type="text"
                required
                placeholder="Trip title (e.g., Science Museum)"
                value={tTitle}
                onChange={(e) => setTTitle(e.target.value)}
                className="ui-input"
              />
              <input
                type="text"
                placeholder="Location"
                value={tLocation}
                onChange={(e) => setTLocation(e.target.value)}
                className="ui-input"
              />
              <input
                type="date"
                value={tDate}
                onChange={(e) => setTDate(e.target.value)}
                className="ui-input"
              />
              <input
                type="number"
                step="0.5"
                min="0"
                placeholder="Hours"
                value={tHours}
                onChange={(e) => setTHours(e.target.value)}
                className="ui-input"
              />
              <input
                type="text"
                placeholder="Subject tag (e.g., Science)"
                value={tSubject}
                onChange={(e) => setTSubject(e.target.value)}
                className="ui-input"
              />
            </div>
            <button
              type="submit"
              disabled={isPending}
              className="ui-btn-primary h-9 px-4 text-sm font-medium"
            >
              Add Field Trip
            </button>
          </form>

          <div className="ui-card divide-y divide-border">
            {trips.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted">
                No field trips logged yet.
              </p>
            ) : (
              trips.map((trip) => (
                <div
                  key={trip.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                >
                  <div>
                    <span className="font-medium">{trip.title}</span>
                    {trip.location ? (
                      <span className="text-muted"> — {trip.location}</span>
                    ) : null}
                    <div className="text-xs text-muted">
                      {trip.studentName} · {trip.tripDate} · {trip.hours}h
                      {trip.subjectTag ? ` · ${trip.subjectTag}` : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => {
                      startTransition(async () => {
                        await deleteFieldTripAction(trip.id);
                        router.refresh();
                      });
                    }}
                    className="text-xs text-danger hover:underline"
                  >
                    Remove
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}

      {tab === "activities" ? (
        <div className="space-y-4">
          <form onSubmit={submitActivity} className="ui-card space-y-3 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold">
                {editingActivityId
                  ? "Edit Activity / Service Entry"
                  : "Log Extracurricular / Volunteer Hours"}
              </h2>
              {editingActivityId ? (
                <button
                  type="button"
                  onClick={resetActivityForm}
                  className="text-xs font-medium text-muted hover:text-foreground"
                >
                  Cancel Edit
                </button>
              ) : null}
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {role === "parent" && !editingActivityId ? (
                <select
                  aria-label="Student"
                  value={aStudent}
                  onChange={(e) => setAStudent(e.target.value)}
                  className="ui-input"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              ) : null}
              <input
                type="text"
                required
                placeholder="Activity (e.g., Food bank volunteering)"
                value={aTitle}
                onChange={(e) => setATitle(e.target.value)}
                className="ui-input"
              />
              <select
                aria-label="Category"
                value={aCat}
                onChange={(e) =>
                  setACat(e.target.value as ExtracurricularCategory)
                }
                className="ui-input"
              >
                {EXTRACURRICULAR_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {extracurricularCategoryLabel(c)}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Organization (e.g., Oak Ridge Food Bank)"
                value={aOrg}
                onChange={(e) => setAOrg(e.target.value)}
                className="ui-input"
              />
              <input
                type="text"
                placeholder="Role / Position (e.g., Lead Volunteer)"
                value={aRole}
                onChange={(e) => setARole(e.target.value)}
                className="ui-input"
              />
              <select
                aria-label="Grade Level"
                value={aGrade}
                onChange={(e) => setAGrade(e.target.value)}
                className="ui-input"
              >
                <option value="">No specific grade</option>
                {ACTIVITY_GRADE_LEVELS.map((g) => (
                  <option key={g} value={String(g)}>
                    {g}th Grade
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={aDate}
                onChange={(e) => setADate(e.target.value)}
                className="ui-input"
              />
              <input
                type="number"
                step="0.25"
                min="0"
                placeholder="Hours"
                value={aHours}
                onChange={(e) => setAHours(e.target.value)}
                className="ui-input"
              />
              <input
                type="text"
                placeholder="Supervisor name (optional)"
                value={aSupervisor}
                onChange={(e) => setASupervisor(e.target.value)}
                className="ui-input"
              />
              <input
                type="text"
                placeholder="Supervisor email / phone (optional)"
                value={aContact}
                onChange={(e) => setAContact(e.target.value)}
                className="ui-input"
              />
              <input
                type="text"
                placeholder="Notes (duties, achievements)"
                value={aNotes}
                onChange={(e) => setANotes(e.target.value)}
                className="ui-input sm:col-span-2"
              />
            </div>
            <div className="flex flex-wrap items-center gap-4">
              {role === "parent" ? (
                <>
                  <label className="inline-flex items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={aVerified}
                      onChange={(e) => setAVerified(e.target.checked)}
                    />
                    Verified by parent/supervisor
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={aOnTranscript}
                      onChange={(e) => setAOnTranscript(e.target.checked)}
                    />
                    Include on official transcript
                  </label>
                </>
              ) : null}
              <button
                type="submit"
                disabled={isPending}
                className="ui-btn-primary ml-auto h-9 px-4 text-sm font-medium disabled:opacity-50"
              >
                {editingActivityId ? "Save Changes" : "Add Activity"}
              </button>
            </div>
          </form>

          <div className="ui-card divide-y divide-border">
            {activities.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted">
                No extracurricular or volunteer hours logged yet.
              </p>
            ) : (
              activities.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{item.activity}</span>
                      {item.organization ? (
                        <span className="text-xs text-muted">
                          @ {item.organization}
                        </span>
                      ) : null}
                      <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[10.5px] font-medium text-accent">
                        {extracurricularCategoryLabel(item.category)}
                      </span>
                      {item.verified ? (
                        <span className="rounded-full bg-success-soft px-2 py-0.5 text-[10.5px] font-semibold text-success">
                          Verified
                        </span>
                      ) : null}
                      {!item.includeOnTranscript ? (
                        <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[10.5px] font-medium text-muted">
                          Hidden from transcript
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-0.5 text-xs text-muted">
                      {[
                        item.studentName,
                        item.positionRole ? `Role: ${item.positionRole}` : null,
                        item.gradeLevel != null
                          ? `Grade ${item.gradeLevel}`
                          : null,
                        item.activityDate,
                        `${item.hours}h`,
                        item.supervisorName
                          ? `Sup: ${item.supervisorName}`
                          : null,
                        item.notes,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {role === "parent" ? (
                      <>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => {
                            startTransition(async () => {
                              await toggleExtracurricularVerifiedAction(
                                item.id,
                                !item.verified,
                              );
                              router.refresh();
                            });
                          }}
                          className="rounded-md border border-border-strong px-2 py-1 font-medium text-muted hover:bg-surface-muted hover:text-foreground"
                        >
                          {item.verified ? "Unverify" : "Verify"}
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => {
                            startTransition(async () => {
                              await toggleExtracurricularTranscriptAction(
                                item.id,
                                !item.includeOnTranscript,
                              );
                              router.refresh();
                            });
                          }}
                          className="rounded-md border border-border-strong px-2 py-1 font-medium text-muted hover:bg-surface-muted hover:text-foreground"
                        >
                          {item.includeOnTranscript ? "Hide" : "Show"}
                        </button>
                      </>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => startEditActivity(item)}
                      className="font-medium text-accent hover:underline"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        startTransition(async () => {
                          await deleteExtracurricularAction(item.id);
                          router.refresh();
                        });
                      }}
                      className="text-danger hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}

      {tab === "honors" ? (
        <HonorsTab
          role={role}
          todayISO={todayISO}
          students={students}
          defaultStudentId={defaultStudent}
          honors={honors}
          onError={setError}
        />
      ) : null}
    </div>
  );
}

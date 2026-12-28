"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  EXTRACURRICULAR_CATEGORIES,
  extracurricularCategoryLabel,
  type ExtracurricularCategory,
} from "@/domain/records";
import {
  addExtracurricularAction,
  addFieldTripAction,
  addReadingLogAction,
  deleteExtracurricularAction,
  deleteFieldTripAction,
  deleteReadingLogAction,
} from "@/server/logs-actions";

type Tab = "reading" | "trips" | "activities";

type Props = {
  role: "parent" | "student";
  todayISO: string;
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
  activities: Array<{
    id: string;
    studentName: string;
    activity: string;
    category: ExtracurricularCategory;
    activityDate: string;
    hours: number;
    notes: string | null;
  }>;
  activitySummary: { totalHours: number; volunteerHours: number };
};

export function LogsWorkspace({
  role,
  todayISO,
  students,
  selectedStudentId,
  reading,
  readingSummary,
  trips,
  activities,
  activitySummary,
}: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("reading");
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

  // Activity form
  const [aStudent, setAStudent] = useState(defaultStudent);
  const [aTitle, setATitle] = useState("");
  const [aCat, setACat] = useState<ExtracurricularCategory>("volunteer");
  const [aDate, setADate] = useState(todayISO);
  const [aHours, setAHours] = useState("2");
  const [aNotes, setANotes] = useState("");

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
    startTransition(async () => {
      const res = await addExtracurricularAction({
        studentUserId: role === "parent" ? aStudent : undefined,
        activity: aTitle,
        category: aCat,
        activityDate: aDate,
        hours: Number.parseFloat(aHours) || 0,
        notes: aNotes || null,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setATitle("");
      setANotes("");
      router.refresh();
    });
  }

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
            Field Trips
          </div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">
            {trips.length}
          </div>
          <div className="mt-1 text-xs text-muted">
            {Math.round(trips.reduce((s, t) => s + t.hours, 0) * 10) / 10}h total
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
            {activities.length} entries
          </div>
        </div>
        <div className="ui-card p-4">
          <div className="text-xs font-medium uppercase tracking-wider text-muted">
            Volunteer Hours
          </div>
          <div className="mt-1 text-2xl font-semibold tabular-nums text-success">
            {activitySummary.volunteerHours}h
          </div>
          <div className="mt-1 text-xs text-muted">
            Synced to High School Planner
          </div>
        </div>
      </div>

      <div className="inline-flex gap-1 rounded-lg bg-surface-muted p-1 text-xs">
        {(
          [
            { key: "reading", label: `Reading Log (${reading.length})` },
            { key: "trips", label: `Field Trips (${trips.length})` },
            {
              key: "activities",
              label: `Extracurriculars & Service (${activities.length})`,
            },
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
            <h2 className="text-base font-semibold">
              Log Extracurricular / Volunteer Hours
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {role === "parent" ? (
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
                placeholder="Notes (supervisor, role)"
                value={aNotes}
                onChange={(e) => setANotes(e.target.value)}
                className="ui-input"
              />
            </div>
            <button
              type="submit"
              disabled={isPending}
              className="ui-btn-primary h-9 px-4 text-sm font-medium"
            >
              Add Activity
            </button>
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
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                >
                  <div>
                    <span className="font-medium">{item.activity}</span>
                    <span className="ml-2 rounded-full bg-accent-soft px-2 py-0.5 text-[10.5px] font-medium text-accent">
                      {extracurricularCategoryLabel(item.category)}
                    </span>
                    <div className="text-xs text-muted">
                      {item.studentName} · {item.activityDate} · {item.hours}h
                      {item.notes ? ` · ${item.notes}` : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => {
                      startTransition(async () => {
                        await deleteExtracurricularAction(item.id);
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
    </div>
  );
}

import { and, asc, desc, eq, ilike, inArray, or } from "drizzle-orm";
import { db } from "@/db/client";
import {
  assignments,
  budgetItems,
  courses,
  lessons,
  notes,
  portfolioSamples,
  readingLogs,
  users,
} from "@/db/schema";
import {
  MAX_RESULTS_PER_KIND,
  MIN_SEARCH_QUERY_LENGTH,
  appendStudentFilterToHref,
  normalizeSearchQuery,
  type SearchApiResponse,
  type SearchResultItem,
} from "@/domain/search";
import { isUuid } from "@/domain/uuid";
import {
  resolveHouseholdCourseStudents,
  resolveStudentEffectiveCourses,
} from "@/server/course-enrollments";
import { getSessionUser, resolveStudentFilter } from "@/server/profile";

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (match) => `\\${match}`);
}

function truncateSnippet(value: string, maxLength = 72): string {
  const collapsed = value.replace(/\s+/g, " ").trim();
  if (!collapsed) return "";
  if (collapsed.length <= maxLength) return collapsed;
  return `${collapsed.slice(0, maxLength - 1).trimEnd()}…`;
}

function formatCents(amountCents: number): string {
  const dollars = amountCents / 100;
  return Number.isInteger(dollars)
    ? `$${dollars}`
    : `$${dollars.toFixed(2)}`;
}

export async function runGlobalSearch(
  userId: string,
  rawQuery: string,
  studentFilterId?: string | null,
): Promise<SearchApiResponse> {
  const query = normalizeSearchQuery(rawQuery);
  if (query.length < MIN_SEARCH_QUERY_LENGTH) {
    return { query, results: [], totalCount: 0 };
  }

  const user = await getSessionUser(userId);
  if (!user) {
    return { query, results: [], totalCount: 0 };
  }

  const pattern = `%${escapeLikePattern(query)}%`;

  if (user.role === "student") {
    const enrolledCourses = await resolveStudentEffectiveCourses(user.id);
    const enrolledCourseIds = [
      ...new Set(enrolledCourses.map((entry) => entry.courseId)),
    ];

    const [
      courseRows,
      lessonRows,
      assignmentRows,
      noteRows,
      readingRows,
      portfolioRows,
    ] = await Promise.all([
      enrolledCourseIds.length > 0
        ? db
            .select({
              id: courses.id,
              title: courses.title,
              teacherName: courses.teacherName,
              status: courses.status,
            })
            .from(courses)
            .where(
              and(
                eq(courses.householdId, user.householdId),
                inArray(courses.id, enrolledCourseIds),
                or(
                  ilike(courses.title, pattern),
                  ilike(courses.teacherName, pattern),
                ),
              ),
            )
            .orderBy(asc(courses.dailyOrder), asc(courses.title))
            .limit(MAX_RESULTS_PER_KIND)
        : Promise.resolve([]),
      enrolledCourseIds.length > 0
        ? db
            .select({
              id: lessons.id,
              courseId: lessons.courseId,
              title: lessons.title,
              dueDate: lessons.dueDate,
              courseTitle: courses.title,
            })
            .from(lessons)
            .innerJoin(courses, eq(lessons.courseId, courses.id))
            .where(
              and(
                eq(courses.householdId, user.householdId),
                inArray(lessons.courseId, enrolledCourseIds),
                or(
                  ilike(lessons.title, pattern),
                  ilike(lessons.overview, pattern),
                ),
              ),
            )
            .orderBy(asc(lessons.sortOrder), asc(lessons.title))
            .limit(MAX_RESULTS_PER_KIND)
        : Promise.resolve([]),
      enrolledCourseIds.length > 0
        ? db
            .select({
              id: assignments.id,
              title: assignments.title,
              gradebookTitle: assignments.gradebookTitle,
              courseTitle: courses.title,
            })
            .from(assignments)
            .innerJoin(courses, eq(assignments.courseId, courses.id))
            .where(
              and(
                eq(courses.householdId, user.householdId),
                inArray(assignments.courseId, enrolledCourseIds),
                or(
                  ilike(assignments.title, pattern),
                  ilike(assignments.gradebookTitle, pattern),
                ),
              ),
            )
            .orderBy(asc(assignments.sortOrder), asc(assignments.title))
            .limit(MAX_RESULTS_PER_KIND)
        : Promise.resolve([]),
      db
        .select({
          id: notes.id,
          title: notes.title,
          body: notes.body,
        })
        .from(notes)
        .where(
          and(
            eq(notes.householdId, user.householdId),
            eq(notes.authorUserId, user.id),
            or(ilike(notes.title, pattern), ilike(notes.body, pattern)),
          ),
        )
        .orderBy(desc(notes.updatedAt))
        .limit(MAX_RESULTS_PER_KIND),
      db
        .select({
          id: readingLogs.id,
          title: readingLogs.title,
          author: readingLogs.author,
          dateFinished: readingLogs.dateFinished,
        })
        .from(readingLogs)
        .where(
          and(
            eq(readingLogs.householdId, user.householdId),
            eq(readingLogs.studentUserId, user.id),
            or(
              ilike(readingLogs.title, pattern),
              ilike(readingLogs.author, pattern),
            ),
          ),
        )
        .orderBy(desc(readingLogs.dateFinished))
        .limit(MAX_RESULTS_PER_KIND),
      db
        .select({
          id: portfolioSamples.id,
          title: portfolioSamples.title,
          category: portfolioSamples.category,
          sampleDate: portfolioSamples.sampleDate,
          attachmentName: portfolioSamples.attachmentName,
        })
        .from(portfolioSamples)
        .where(
          and(
            eq(portfolioSamples.householdId, user.householdId),
            eq(portfolioSamples.studentUserId, user.id),
            or(
              ilike(portfolioSamples.title, pattern),
              ilike(portfolioSamples.attachmentName, pattern),
            ),
          ),
        )
        .orderBy(desc(portfolioSamples.sampleDate))
        .limit(MAX_RESULTS_PER_KIND),
    ]);

    const results: SearchResultItem[] = [
      ...courseRows.map((row): SearchResultItem => ({
        id: `course-${row.id}`,
        kind: "course",
        title: row.title,
        subtitle: row.teacherName
          ? `${row.teacherName} · ${row.status}`
          : row.status === "active"
            ? "Active course"
            : row.status,
        href: `/student/courses/${row.id}`,
        badge: "Course",
      })),
      ...lessonRows.map((row): SearchResultItem => ({
        id: `lesson-${row.id}`,
        kind: "lesson",
        title: row.title,
        subtitle: row.dueDate
          ? `${row.courseTitle} · Due ${row.dueDate}`
          : row.courseTitle,
        href: `/courses/${row.courseId}/${row.id}`,
        badge: "Lesson",
      })),
      ...assignmentRows.map((row): SearchResultItem => ({
        id: `assignment-${row.id}`,
        kind: "assignment",
        title: row.title,
        subtitle:
          row.gradebookTitle && row.gradebookTitle !== row.title
            ? `${row.courseTitle} · ${row.gradebookTitle}`
            : row.courseTitle,
        href: "/student/assignments",
        badge: "Assignment",
      })),
      ...noteRows.map((row): SearchResultItem => ({
        id: `note-${row.id}`,
        kind: "note",
        title: row.title,
        subtitle: truncateSnippet(row.body) || "Study note",
        href: "/student/notes",
        badge: "Note",
      })),
      ...readingRows.map((row): SearchResultItem => ({
        id: `reading-${row.id}`,
        kind: "reading",
        title: row.title,
        subtitle: row.author
          ? `${row.author} · Finished ${row.dateFinished}`
          : `Finished ${row.dateFinished}`,
        href: "/logs",
        badge: "Reading",
      })),
      ...portfolioRows.map((row): SearchResultItem => ({
        id: `portfolio-${row.id}`,
        kind: "portfolio",
        title: row.title,
        subtitle: row.attachmentName
          ? `${row.category} · ${row.attachmentName}`
          : `${row.category} · ${row.sampleDate}`,
        href: "/portfolio",
        badge: "Portfolio",
      })),
    ];

    return {
      query,
      results,
      totalCount: results.length,
    };
  }

  const candidateStudentId =
    studentFilterId && isUuid(studentFilterId) ? studentFilterId : null;
  const effectiveStudentId = await resolveStudentFilter(
    user.id,
    candidateStudentId,
  );

  const studentCourseIds = effectiveStudentId
    ? [
        ...new Set(
          (
            await resolveHouseholdCourseStudents(user.householdId, {
              studentUserId: effectiveStudentId,
            })
          ).map((entry) => entry.courseId),
        ),
      ]
    : null;

  const hasCourseScope = studentCourseIds === null || studentCourseIds.length > 0;

  const [
    courseRows,
    lessonRows,
    assignmentRows,
    noteRows,
    readingRows,
    portfolioRows,
    budgetRows,
    studentRows,
  ] = await Promise.all([
    hasCourseScope
      ? db
          .select({
            id: courses.id,
            title: courses.title,
            teacherName: courses.teacherName,
            status: courses.status,
          })
          .from(courses)
          .where(
            and(
              eq(courses.householdId, user.householdId),
              studentCourseIds ? inArray(courses.id, studentCourseIds) : undefined,
              or(
                ilike(courses.title, pattern),
                ilike(courses.teacherName, pattern),
              ),
            ),
          )
          .orderBy(asc(courses.dailyOrder), asc(courses.title))
          .limit(MAX_RESULTS_PER_KIND)
      : Promise.resolve([]),
    hasCourseScope
      ? db
          .select({
            id: lessons.id,
            courseId: lessons.courseId,
            title: lessons.title,
            dueDate: lessons.dueDate,
            courseTitle: courses.title,
          })
          .from(lessons)
          .innerJoin(courses, eq(lessons.courseId, courses.id))
          .where(
            and(
              eq(courses.householdId, user.householdId),
              studentCourseIds
                ? inArray(lessons.courseId, studentCourseIds)
                : undefined,
              or(
                ilike(lessons.title, pattern),
                ilike(lessons.overview, pattern),
              ),
            ),
          )
          .orderBy(asc(lessons.sortOrder), asc(lessons.title))
          .limit(MAX_RESULTS_PER_KIND)
      : Promise.resolve([]),
    hasCourseScope
      ? db
          .select({
            id: assignments.id,
            title: assignments.title,
            gradebookTitle: assignments.gradebookTitle,
            courseTitle: courses.title,
          })
          .from(assignments)
          .innerJoin(courses, eq(assignments.courseId, courses.id))
          .where(
            and(
              eq(courses.householdId, user.householdId),
              studentCourseIds
                ? inArray(assignments.courseId, studentCourseIds)
                : undefined,
              or(
                ilike(assignments.title, pattern),
                ilike(assignments.gradebookTitle, pattern),
              ),
            ),
          )
          .orderBy(asc(assignments.sortOrder), asc(assignments.title))
          .limit(MAX_RESULTS_PER_KIND)
      : Promise.resolve([]),
    db
      .select({
        id: notes.id,
        title: notes.title,
        body: notes.body,
      })
      .from(notes)
      .where(
        and(
          eq(notes.householdId, user.householdId),
          eq(notes.authorUserId, user.id),
          or(ilike(notes.title, pattern), ilike(notes.body, pattern)),
        ),
      )
      .orderBy(desc(notes.updatedAt))
      .limit(MAX_RESULTS_PER_KIND),
    db
      .select({
        id: readingLogs.id,
        title: readingLogs.title,
        author: readingLogs.author,
        dateFinished: readingLogs.dateFinished,
      })
      .from(readingLogs)
      .where(
        and(
          eq(readingLogs.householdId, user.householdId),
          effectiveStudentId
            ? eq(readingLogs.studentUserId, effectiveStudentId)
            : undefined,
          or(
            ilike(readingLogs.title, pattern),
            ilike(readingLogs.author, pattern),
          ),
        ),
      )
      .orderBy(desc(readingLogs.dateFinished))
      .limit(MAX_RESULTS_PER_KIND),
    db
      .select({
        id: portfolioSamples.id,
        title: portfolioSamples.title,
        category: portfolioSamples.category,
        sampleDate: portfolioSamples.sampleDate,
        attachmentName: portfolioSamples.attachmentName,
      })
      .from(portfolioSamples)
      .where(
        and(
          eq(portfolioSamples.householdId, user.householdId),
          effectiveStudentId
            ? eq(portfolioSamples.studentUserId, effectiveStudentId)
            : undefined,
          or(
            ilike(portfolioSamples.title, pattern),
            ilike(portfolioSamples.attachmentName, pattern),
          ),
        ),
      )
      .orderBy(desc(portfolioSamples.sampleDate))
      .limit(MAX_RESULTS_PER_KIND),
    db
      .select({
        id: budgetItems.id,
        title: budgetItems.title,
        vendor: budgetItems.vendor,
        category: budgetItems.category,
        amountCents: budgetItems.amountCents,
      })
      .from(budgetItems)
      .where(
        and(
          eq(budgetItems.householdId, user.householdId),
          or(
            ilike(budgetItems.title, pattern),
            ilike(budgetItems.vendor, pattern),
          ),
        ),
      )
      .orderBy(desc(budgetItems.createdAt))
      .limit(MAX_RESULTS_PER_KIND),
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
      })
      .from(users)
      .where(
        and(
          eq(users.householdId, user.householdId),
          eq(users.role, "student"),
          effectiveStudentId ? eq(users.id, effectiveStudentId) : undefined,
          or(ilike(users.name, pattern), ilike(users.email, pattern)),
        ),
      )
      .orderBy(asc(users.sortOrder), asc(users.name))
      .limit(MAX_RESULTS_PER_KIND),
  ]);

  const assignmentsHref = appendStudentFilterToHref(
    "/assignments",
    effectiveStudentId,
  );
  const logsHref = appendStudentFilterToHref("/logs", effectiveStudentId);
  const portfolioHref = appendStudentFilterToHref(
    "/portfolio",
    effectiveStudentId,
  );

  const results: SearchResultItem[] = [
    ...courseRows.map((row): SearchResultItem => ({
      id: `course-${row.id}`,
      kind: "course",
      title: row.title,
      subtitle: row.teacherName
        ? `${row.teacherName} · ${row.status}`
        : row.status === "active"
          ? "Active course"
          : row.status,
      href: `/courses/${row.id}`,
      badge: "Course",
    })),
    ...lessonRows.map((row): SearchResultItem => ({
      id: `lesson-${row.id}`,
      kind: "lesson",
      title: row.title,
      subtitle: row.dueDate
        ? `${row.courseTitle} · Due ${row.dueDate}`
        : row.courseTitle,
      href: `/courses/${row.courseId}/${row.id}`,
      badge: "Lesson",
    })),
    ...assignmentRows.map((row): SearchResultItem => ({
      id: `assignment-${row.id}`,
      kind: "assignment",
      title: row.title,
      subtitle:
        row.gradebookTitle && row.gradebookTitle !== row.title
          ? `${row.courseTitle} · ${row.gradebookTitle}`
          : row.courseTitle,
      href: assignmentsHref,
      badge: "Assignment",
    })),
    ...noteRows.map((row): SearchResultItem => ({
      id: `note-${row.id}`,
      kind: "note",
      title: row.title,
      subtitle: truncateSnippet(row.body) || "Note",
      href: "/notes",
      badge: "Note",
    })),
    ...readingRows.map((row): SearchResultItem => ({
      id: `reading-${row.id}`,
      kind: "reading",
      title: row.title,
      subtitle: row.author
        ? `${row.author} · Finished ${row.dateFinished}`
        : `Finished ${row.dateFinished}`,
      href: logsHref,
      badge: "Reading",
    })),
    ...portfolioRows.map((row): SearchResultItem => ({
      id: `portfolio-${row.id}`,
      kind: "portfolio",
      title: row.title,
      subtitle: row.attachmentName
        ? `${row.category} · ${row.attachmentName}`
        : `${row.category} · ${row.sampleDate}`,
      href: portfolioHref,
      badge: "Portfolio",
    })),
    ...budgetRows.map((row): SearchResultItem => ({
      id: `budget-${row.id}`,
      kind: "budget",
      title: row.title,
      subtitle: [row.vendor ?? row.category, formatCents(row.amountCents)]
        .filter(Boolean)
        .join(" · "),
      href: "/budget",
      badge: "Budget",
    })),
    ...studentRows.map((row): SearchResultItem => ({
      id: `student-${row.id}`,
      kind: "student",
      title: row.name,
      subtitle: row.email,
      href: `/profile/student/${row.id}`,
      badge: "Student",
    })),
  ];

  return {
    query,
    results,
    totalCount: results.length,
  };
}

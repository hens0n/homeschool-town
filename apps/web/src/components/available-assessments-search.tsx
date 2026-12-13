"use client";

import { useState } from "react";
import Link from "next/link";
import {
  availableAssessmentActionLabel,
  availableAssessmentCourses,
  emptyAvailableAssessmentsMessage,
  filterAvailableAssessments,
} from "@/domain/available-assessments";
import type { StudentAvailableItem } from "@/server/student-assignments";

export function AvailableAssessmentsSearch({
  rows,
}: {
  rows: StudentAvailableItem[];
}) {
  const [query, setQuery] = useState("");
  const [course, setCourse] = useState("");
  const courses = availableAssessmentCourses(rows);
  const visible = filterAvailableAssessments(rows, query, course);

  return (
    <div className="mt-6">
      <div className="flex flex-wrap gap-4">
        <label className="block text-sm">
          <span className="mb-1 block text-black/60 dark:text-white/60">
            Search
          </span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="w-full max-w-sm rounded-md border border-black/15 px-3 py-1.5 dark:border-white/20 dark:bg-transparent"
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-black/60 dark:text-white/60">
            Course
          </span>
          <select
            value={course}
            onChange={(event) => setCourse(event.target.value)}
            className="rounded-md border border-black/15 bg-transparent px-3 py-1.5 dark:border-white/20"
          >
            <option value="">All Courses</option>
            {courses.map((title) => (
              <option key={title} value={title}>
                {title}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="mt-4">
        {visible.length === 0 ? (
          <p className="text-sm text-black/60 dark:text-white/60">
            {emptyAvailableAssessmentsMessage()}
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-black/10 dark:border-white/10">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-black/10 bg-black/[0.02] dark:border-white/10 dark:bg-white/[0.04]">
                <tr>
                  <th className="px-4 py-3 font-medium">Title</th>
                  <th className="px-4 py-3 font-medium">Course</th>
                  <th className="px-4 py-3 font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  <tr
                    key={row.id}
                    className="border-b border-black/5 last:border-0 dark:border-white/5"
                  >
                    <td className="px-4 py-3">{row.title}</td>
                    <td className="px-4 py-3">{row.courseTitle}</td>
                    <td className="px-4 py-3">
                      <Link
                        href={row.href}
                        className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                      >
                        {availableAssessmentActionLabel()}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

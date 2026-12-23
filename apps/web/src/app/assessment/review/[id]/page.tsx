import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { GradeAssessmentForm } from "@/components/grade-assessment/grade-assessment-form";
import { StudentShell } from "@/components/student-shell";
import { isUuid } from "@/domain/uuid";
import { readSession } from "@/auth/session";
import {
  getGradeAssessment,
  getStudentReviewAssessment,
} from "@/server/assessment-taking";

type ReviewAssessmentPageProps = {
  params: Promise<{ id: string }>;
};

export default async function ReviewAssessmentPage({
  params,
}: ReviewAssessmentPageProps) {
  const session = await readSession();
  if (!session) redirect("/auth");

  const { id } = await params;
  if (!isUuid(id)) notFound();

  if (session.role === "student") {
    const review = await getStudentReviewAssessment(id, session.userId);
    if (!review) {
      notFound();
    }

    const pct =
      review.totalPossible > 0
        ? Math.round((review.totalEarned / review.totalPossible) * 100)
        : 0;

    return (
      <StudentShell active="assignments">
        <p className="text-sm">
          <Link
            href="/student/assignments"
            className="font-medium text-blue-600 hover:underline dark:text-blue-400"
          >
            Back to Assignments
          </Link>
        </p>
        <div className="mt-4 flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Review Assessment: {review.title}
            </h1>
            <p className="mt-1 text-sm text-black/60 dark:text-white/60">
              {review.courseTitle} · {review.graded ? "Graded" : review.status}
            </p>
          </div>
          <p className="text-sm font-medium">
            Score: {review.totalEarned} / {review.totalPossible} ({pct}%)
          </p>
        </div>

        <ol className="mt-6 space-y-4">
          {review.questions.map((q, index) => (
            <li
              key={q.id}
              className="rounded-lg border border-black/10 p-4 text-sm dark:border-white/15"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium">
                  Question {index + 1}: {q.prompt}
                </p>
                <span
                  className={
                    q.isCorrect === true
                      ? "rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300"
                      : q.isCorrect === false
                        ? "rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-800 dark:bg-red-900/40 dark:text-red-300"
                        : "rounded-full bg-black/5 px-2.5 py-0.5 text-xs font-medium dark:bg-white/10"
                  }
                >
                  {q.pointsEarned} / {q.pointsPossible} pts
                </span>
              </div>
              <dl className="mt-3 grid gap-2 sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-medium text-black/50 dark:text-white/50">
                    Your Answer
                  </dt>
                  <dd className="mt-0.5">{q.studentAnswer ?? "—"}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-black/50 dark:text-white/50">
                    Correct Answer
                  </dt>
                  <dd className="mt-0.5">{q.correctAnswer}</dd>
                </div>
              </dl>
              {q.comment ? (
                <div className="mt-3 rounded-md bg-black/[0.03] px-3 py-2 dark:bg-white/[0.05]">
                  <p className="text-xs font-medium text-black/50 dark:text-white/50">
                    Parent Comment
                  </p>
                  <p className="mt-0.5">{q.comment}</p>
                </div>
              ) : null}
            </li>
          ))}
        </ol>
      </StudentShell>
    );
  }

  const assessment = await getGradeAssessment(id, session.userId, "review");

  if (!assessment) {
    notFound();
  }

  return (
    <AppShell active="assignments">
      <GradeAssessmentForm assessment={assessment} />
    </AppShell>
  );
}

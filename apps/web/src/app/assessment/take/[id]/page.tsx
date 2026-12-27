import Link from "next/link";
import { notFound } from "next/navigation";
import { StudentShell } from "@/components/student-shell";
import { StudentTakeForm } from "@/components/student-take-form";
import { isUuid } from "@/domain/uuid";
import { requireStudent } from "@/auth/session";
import { getStudentTakeAssessment } from "@/server/student-assignments";

type Props = { params: Promise<{ id: string }> };

export default async function TakeAssessmentPage({ params }: Props) {
  const session = await requireStudent();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const assessment = await getStudentTakeAssessment(id, session.userId);
  if (!assessment) notFound();

  const testMode = !assessment.locked && assessment.questions.length > 0;

  return (
    <StudentShell active="assignments" testMode={testMode}>
      <p className="text-sm">
        {testMode ? (
          <span
            aria-disabled="true"
            className="cursor-not-allowed font-medium text-black/40 dark:text-white/40"
          >
            Back to Assignments
          </span>
        ) : (
          <Link
            href="/student/assignments"
            className="font-medium text-blue-600 hover:underline dark:text-blue-400"
          >
            Back to Assignments
          </Link>
        )}
      </p>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight">
        {assessment.title}
      </h1>
      <StudentTakeForm assessment={assessment} />
    </StudentShell>
  );
}

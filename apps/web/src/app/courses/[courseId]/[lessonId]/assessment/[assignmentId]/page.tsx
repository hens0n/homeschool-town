import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { AssessmentBuilder } from "@/components/assessment-builder";
import { requireParent } from "@/auth/session";
import { isUuid } from "@/domain/uuid";
import { getAssessmentForBuilder } from "@/server/assessment-builder";

type Props = {
  params: Promise<{
    courseId: string;
    lessonId: string;
    assignmentId: string;
  }>;
};

export default async function AssessmentBuilderPage({ params }: Props) {
  const session = await requireParent();
  const { courseId, lessonId, assignmentId } = await params;
  if (!isUuid(courseId) || !isUuid(lessonId) || !isUuid(assignmentId)) {
    notFound();
  }

  const assessment = await getAssessmentForBuilder(
    session.userId,
    courseId,
    lessonId,
    assignmentId,
  );
  if (!assessment) notFound();

  return (
    <AppShell active="courses">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <Link
          href={`/courses/${courseId}/${lessonId}`}
          className="font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          Back to {assessment.lessonTitle}
        </Link>
        <span className="text-black/55 dark:text-white/55">
          {assessment.courseTitle}
        </span>
      </div>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight">
        {assessment.assignmentTitle}
      </h1>
      <p className="mt-1 text-sm text-black/60 dark:text-white/60">
        Build questions, answer keys, and point values for this online
        assessment.
      </p>
      <div className="mt-6">
        <AssessmentBuilder assessment={assessment} />
      </div>
    </AppShell>
  );
}

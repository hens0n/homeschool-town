import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { GradeAssessmentForm } from "@/components/grade-assessment/grade-assessment-form";
import { isUuid } from "@/domain/uuid";
import { requireParent } from "@/auth/session";
import { getGradeAssessment } from "@/server/assessment-taking";

type GradeAssessmentPageProps = {
  params: Promise<{ id: string }>;
};

export default async function GradeAssessmentPage({
  params,
}: GradeAssessmentPageProps) {
  const session = await requireParent();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const assessment = await getGradeAssessment(id, session.userId, "grade");

  if (!assessment) {
    notFound();
  }

  return (
    <AppShell active="assignments">
      <GradeAssessmentForm assessment={assessment} />
    </AppShell>
  );
}
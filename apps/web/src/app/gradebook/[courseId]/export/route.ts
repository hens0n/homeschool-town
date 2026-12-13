import { requireParent } from "@/auth/session";
import { gradebookCsv, gradebookCsvFilename } from "@/domain/gradebook";
import {
  getGradebookCourse,
  listGradebookTakings,
} from "@/server/gradebook";

type Props = { params: Promise<{ courseId: string }> };

export async function GET(_request: Request, { params }: Props) {
  const session = await requireParent();
  const { courseId } = await params;
  const course = await getGradebookCourse(session.userId, courseId);
  if (!course) return new Response("Not found", { status: 404 });

  const rows = await listGradebookTakings(session.userId, courseId);
  const body = gradebookCsv(rows, course.gradeScale);
  const filename = gradebookCsvFilename(course.title, course.studentName);

  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}

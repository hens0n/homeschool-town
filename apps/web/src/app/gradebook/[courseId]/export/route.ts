import { NextResponse } from "next/server";
import { z } from "zod";
import { readSession } from "@/auth/session";
import { gradebookCsv, gradebookCsvFilename } from "@/domain/gradebook";
import {
  getGradebookCourse,
  listGradebookTakings,
} from "@/server/gradebook";

type Props = { params: Promise<{ courseId: string }> };

const courseIdSchema = z.string().uuid();

export async function GET(_request: Request, { params }: Props) {
  const session = await readSession();
  if (!session || session.role !== "parent") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { courseId: rawCourseId } = await params;
  const parsedCourseId = courseIdSchema.safeParse(rawCourseId);
  if (!parsedCourseId.success) {
    return NextResponse.json({ error: "Invalid courseId" }, { status: 400 });
  }

  const courseId = parsedCourseId.data;
  const course = await getGradebookCourse(session.userId, courseId);
  if (!course) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const rows = await listGradebookTakings(session.userId, courseId);
  const body = gradebookCsv(rows, course.gradeScale);
  const filename = gradebookCsvFilename(course.title, course.studentName);

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}

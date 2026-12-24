"use server";

import { z } from "zod";
import { requireParent } from "@/auth/session";
import { revalidateGradebookCourseSurfaces } from "@/server/revalidate";
import {
  createReportPeriodForCourse,
  deleteReportPeriodForCourse,
} from "@/server/report-periods";

const createPeriodSchema = z.object({
  courseId: z.string().uuid(),
  name: z.string().trim().min(1, "Period name is required").max(120),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid start date"),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid end date"),
});

export async function createReportPeriodAction(input: {
  courseId: string;
  name: string;
  startDate: string;
  endDate: string;
}): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const session = await requireParent();
  const parsed = createPeriodSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid report period",
    };
  }

  const res = await createReportPeriodForCourse(
    session.userId,
    parsed.data.courseId,
    {
      name: parsed.data.name,
      startDate: parsed.data.startDate,
      endDate: parsed.data.endDate,
    },
  );
  if (res.ok) {
    revalidateGradebookCourseSurfaces(parsed.data.courseId);
  }
  return res;
}

export async function deleteReportPeriodAction(
  courseId: string,
  periodId: string,
): Promise<void> {
  const session = await requireParent();
  const parsed = z
    .object({
      courseId: z.string().uuid(),
      periodId: z.string().uuid(),
    })
    .parse({ courseId, periodId });

  await deleteReportPeriodForCourse(
    session.userId,
    parsed.courseId,
    parsed.periodId,
  );
  revalidateGradebookCourseSurfaces(parsed.courseId);
}

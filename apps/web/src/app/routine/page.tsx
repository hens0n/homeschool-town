import { requireParent } from "@/auth/session";
import { AppShell } from "@/components/app-shell";
import { RecordsSubnav } from "@/components/records-subnav";
import { RoutineWorkspace } from "@/components/routine-workspace";
import { formatISODate } from "@/domain/calendar";
import { parseStudentFilter } from "@/domain/student-filter";
import {
  listHouseholdStudents,
  resolveStudentFilter,
} from "@/server/profile";
import { listRoutineTasksForParent } from "@/server/routine";

type Props = { searchParams: Promise<{ student?: string }> };

export default async function RoutinePage({ searchParams }: Props) {
  const session = await requireParent();
  const params = await searchParams;
  const studentId = await resolveStudentFilter(
    session.userId,
    parseStudentFilter(params.student),
  );
  const todayISO = formatISODate(new Date());
  const [students, tasks] = await Promise.all([
    listHouseholdStudents(session.userId),
    listRoutineTasksForParent(session.userId, studentId, todayISO),
  ]);

  return (
    <AppShell active="records">
      <h1 className="text-2xl font-semibold tracking-tight">
        Daily Routine &amp; Chores
      </h1>
      <p className="mt-0.5 text-sm text-muted">
        Manage recurring chores, reading habits, and checklists shown on each
        student&apos;s Today view.
      </p>
      <RecordsSubnav active="routine" studentId={studentId} />
      <div className="mt-6">
        <RoutineWorkspace
          students={students}
          selectedStudentId={studentId}
          tasks={tasks}
          todayISO={todayISO}
        />
      </div>
    </AppShell>
  );
}

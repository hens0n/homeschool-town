import { requireStudent } from "@/auth/session";
import { StudentShell } from "@/components/student-shell";
import { StudentTodayChecklist } from "@/components/student-today-checklist";
import { getStudentTodayChecklist } from "@/server/routine";

export default async function StudentTodayPage() {
  const session = await requireStudent();
  const data = await getStudentTodayChecklist(session.userId);

  return (
    <StudentShell active="today">
      <h1 className="text-2xl font-semibold tracking-tight">Today</h1>
      <p className="mt-0.5 text-sm text-muted">
        {data.todayISO} — Your daily lessons, reading, and routine checklist
      </p>
      <div className="mt-6">
        <StudentTodayChecklist
          todayISO={data.todayISO}
          tasks={data.tasks}
          lessons={data.lessons}
          readingMinutesToday={data.readingMinutesToday}
        />
      </div>
    </StudentShell>
  );
}

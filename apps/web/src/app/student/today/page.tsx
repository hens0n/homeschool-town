import { requireStudent } from "@/auth/session";
import { StudentShell } from "@/components/student-shell";
import { StudentTodayChecklist } from "@/components/student-today-checklist";
import { getStudentTodayChecklist } from "@/server/routine";

export default async function StudentTodayPage() {
  const session = await requireStudent();
  const data = await getStudentTodayChecklist(session.userId);

  return (
    <StudentShell active="today">
      <StudentTodayChecklist
        studentName={data.studentName}
        todayISO={data.todayISO}
        streakDays={data.streakDays}
        focusMinutesToday={data.focusMinutesToday}
        readingMinutesToday={data.readingMinutesToday}
        tasks={data.tasks}
        lessons={data.lessons}
        helpRequests={data.helpRequests}
      />
    </StudentShell>
  );
}

import { requireParent } from "@/auth/session";
import { AppShell } from "@/components/app-shell";
import { NotesWorkspace } from "@/components/notes-workspace";
import { parseStudentFilter } from "@/domain/student-filter";
import {
  listNoteCourseOptionsForUser,
  listNoteTagsForUser,
  listNotesForUser,
} from "@/server/notes";
import { resolveStudentFilter } from "@/server/profile";

type Props = { searchParams: Promise<{ student?: string }> };

export default async function NotesPage({ searchParams }: Props) {
  const session = await requireParent();
  const params = await searchParams;
  const studentId = await resolveStudentFilter(
    session.userId,
    parseStudentFilter(params.student),
  );

  const [notes, tags, courses] = await Promise.all([
    listNotesForUser(session.userId),
    listNoteTagsForUser(session.userId),
    listNoteCourseOptionsForUser(session.userId, studentId),
  ]);

  return (
    <AppShell active="notes">
      <h1 className="text-2xl font-semibold tracking-tight">Notes</h1>
      <div className="mt-6">
        <NotesWorkspace
          notes={notes}
          tags={tags}
          courses={courses}
          showPrint
        />
      </div>
    </AppShell>
  );
}

import { requireStudent } from "@/auth/session";
import { NotesWorkspace } from "@/components/notes-workspace";
import { StudentShell } from "@/components/student-shell";
import {
  listNoteCourseOptionsForUser,
  listNoteTagsForUser,
  listNotesForUser,
} from "@/server/notes";

export default async function StudentNotesPage() {
  const session = await requireStudent();

  const [notes, tags, courses] = await Promise.all([
    listNotesForUser(session.userId),
    listNoteTagsForUser(session.userId),
    listNoteCourseOptionsForUser(session.userId),
  ]);

  return (
    <StudentShell active="notes">
      <h1 className="text-2xl font-semibold tracking-tight">Notes</h1>
      <div className="mt-6">
        <NotesWorkspace
          notes={notes}
          tags={tags}
          courses={courses}
          showPrint
        />
      </div>
    </StudentShell>
  );
}

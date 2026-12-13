import { redirect } from "next/navigation";
import { readSession } from "@/auth/session";
import { AppShell } from "@/components/app-shell";
import { LibraryWorkspace } from "@/components/library-workspace";
import { StudentShell } from "@/components/student-shell";
import { listLibraryBooksForUser } from "@/server/library";
import { listHouseholdStudents } from "@/server/profile";

export default async function LibraryPage() {
  const session = await readSession();
  if (!session) redirect("/auth");

  const isStudent = session.role === "student";
  const Shell = isStudent ? StudentShell : AppShell;

  const [books, students] = await Promise.all([
    listLibraryBooksForUser(session.userId),
    isStudent ? Promise.resolve([]) : listHouseholdStudents(session.userId),
  ]);

  return (
    <Shell active="library">
      <h1 className="text-2xl font-semibold tracking-tight">
        {isStudent ? "My Library" : "Library"}
      </h1>
      <LibraryWorkspace
        books={books}
        role={isStudent ? "student" : "parent"}
        students={students}
      />
    </Shell>
  );
}

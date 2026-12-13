import Link from "next/link";
import { redirect } from "next/navigation";
import { readSession } from "@/auth/session";
import { AppShell } from "@/components/app-shell";
import { StudentShell } from "@/components/student-shell";
import { SupportVideosWorkspace } from "@/components/support-videos-workspace";
import { WALKTHROUGH_VIDEOS } from "@/domain/support";

export default async function SupportVideosPage() {
  const session = await readSession();
  if (!session) redirect("/auth");

  const Shell = session.role === "parent" ? AppShell : StudentShell;

  return (
    <Shell active="support">
      <Link
        href="/support"
        className="text-sm font-medium text-blue-600 hover:underline dark:text-blue-400"
      >
        Back to Support
      </Link>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight">
        All Walkthrough Videos
      </h1>
      <SupportVideosWorkspace videos={WALKTHROUGH_VIDEOS} />
    </Shell>
  );
}

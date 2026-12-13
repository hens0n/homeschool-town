import Link from "next/link";
import { redirect } from "next/navigation";
import { readSession } from "@/auth/session";
import { AppShell } from "@/components/app-shell";
import { StudentShell } from "@/components/student-shell";
import { SupportFaqsWorkspace } from "@/components/support-faqs-workspace";
import { SUPPORT_FAQS } from "@/domain/support";

export default async function SupportFaqsPage() {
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
        Knowledge Base FAQs
      </h1>
      <SupportFaqsWorkspace faqs={SUPPORT_FAQS} />
    </Shell>
  );
}

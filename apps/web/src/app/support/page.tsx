import Link from "next/link";
import { redirect } from "next/navigation";
import { readSession } from "@/auth/session";
import { AppShell } from "@/components/app-shell";
import { StudentShell } from "@/components/student-shell";
import { SupportTicketForm } from "@/components/support-ticket-form";
import { SUPPORT_FAQS, WALKTHROUGH_VIDEOS } from "@/domain/support";
import { getSessionUser } from "@/server/profile";

export default async function SupportPage() {
  const session = await readSession();
  if (!session) redirect("/auth");

  const user = await getSessionUser(session.userId);
  if (!user) redirect("/auth");

  const Shell = user.role === "parent" ? AppShell : StudentShell;

  return (
    <Shell active="support">
      <h1 className="text-2xl font-semibold tracking-tight">
        Help &amp; Support
      </h1>
      <p className="mt-2 text-sm text-black/60 dark:text-white/60">
        Browse frequently asked questions, walkthrough guides, or submit a help
        ticket.
      </p>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <section className="rounded-lg border border-black/10 p-5 dark:border-white/15">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold tracking-tight">
              Most Popular FAQs
            </h2>
            <Link
              href="/support/faqs"
              className="text-sm font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              See All FAQs
            </Link>
          </div>
          <ul className="mt-3 space-y-2 text-sm">
            {SUPPORT_FAQS.slice(0, 4).map((faq) => (
              <li key={faq.id}>
                <Link
                  href={`/support/faqview?id=${encodeURIComponent(faq.id)}`}
                  className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                >
                  {faq.title}
                </Link>
                <p className="text-xs text-black/60 dark:text-white/60">
                  {faq.summary}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-lg border border-black/10 p-5 dark:border-white/15">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold tracking-tight">
              Walkthrough Videos
            </h2>
            <Link
              href="/support/faqvids"
              className="text-sm font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              All Walkthrough Videos
            </Link>
          </div>
          <ul className="mt-3 space-y-2 text-sm">
            {WALKTHROUGH_VIDEOS.map((video) => (
              <li
                key={video.id}
                className="flex items-center justify-between gap-3"
              >
                <span>{video.title}</span>
                <span className="text-xs text-black/50 dark:text-white/50">
                  {video.duration}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="mt-8 rounded-lg border border-black/10 p-6 dark:border-white/15">
        <h2 className="text-lg font-semibold tracking-tight">Help Ticket</h2>
        <SupportTicketForm defaultName={user.name} />
      </section>
    </Shell>
  );
}

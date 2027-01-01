import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { readSession } from "@/auth/session";
import { AppShell } from "@/components/app-shell";
import { StudentShell } from "@/components/student-shell";
import { findFaqById, SUPPORT_FAQS } from "@/domain/support";

type Props = {
  searchParams: Promise<{ id?: string }>;
};

export default async function SupportFaqViewPage({ searchParams }: Props) {
  const session = await readSession();
  if (!session) redirect("/auth");

  const { id } = await searchParams;
  const faq = findFaqById(id);
  if (!faq) notFound();

  const Shell = session.role === "parent" ? AppShell : StudentShell;
  const related = SUPPORT_FAQS.filter((item) => item.id !== faq.id).slice(0, 4);

  return (
    <Shell active="support">
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <Link
          href="/support/faqs"
          className="font-medium text-accent hover:underline"
        >
          Back to FAQs
        </Link>
        <Link
          href="/support"
          className="text-muted hover:underline"
        >
          Back to Support
        </Link>
      </div>

      <article className="mt-5 rounded-lg border border-border p-6">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <span className="rounded bg-surface-muted px-2 py-0.5 font-medium">
            {faq.tag}
          </span>
          <span>Updated {faq.updatedAt}</span>
        </div>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight">
          {faq.title}
        </h1>
        <p className="mt-2 text-sm font-medium text-muted">
          {faq.summary}
        </p>
        <div className="mt-4 border-t border-border pt-4 text-sm leading-relaxed text-black/80 dark:text-white/80">
          {faq.body}
        </div>
      </article>

      <section className="mt-8">
        <h2 className="text-base font-semibold tracking-tight">
          Popular Topics
        </h2>
        <ul className="mt-3 space-y-2 text-sm">
          {related.map((item) => (
            <li key={item.id}>
              <Link
                href={`/support/faqview?id=${encodeURIComponent(item.id)}`}
                className="font-medium text-accent hover:underline"
              >
                {item.title}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </Shell>
  );
}

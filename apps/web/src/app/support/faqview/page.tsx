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
          className="font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          Back to FAQs
        </Link>
        <Link
          href="/support"
          className="text-black/60 hover:underline dark:text-white/60"
        >
          Back to Support
        </Link>
      </div>

      <article className="mt-5 rounded-lg border border-black/10 p-6 dark:border-white/15">
        <div className="flex flex-wrap items-center gap-2 text-xs text-black/60 dark:text-white/60">
          <span className="rounded bg-black/5 px-2 py-0.5 font-medium dark:bg-white/10">
            {faq.tag}
          </span>
          <span>Updated {faq.updatedAt}</span>
        </div>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight">
          {faq.title}
        </h1>
        <p className="mt-2 text-sm font-medium text-black/70 dark:text-white/70">
          {faq.summary}
        </p>
        <div className="mt-4 border-t border-black/10 pt-4 text-sm leading-relaxed text-black/80 dark:border-white/10 dark:text-white/80">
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
                className="font-medium text-blue-600 hover:underline dark:text-blue-400"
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

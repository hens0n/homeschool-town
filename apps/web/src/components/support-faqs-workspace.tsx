"use client";

import Link from "next/link";
import { useState } from "react";
import { faqTags, filterFaqs, type SupportFaq } from "@/domain/support";

export function SupportFaqsWorkspace({ faqs }: { faqs: SupportFaq[] }) {
  const [query, setQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(faqs[0]?.id ?? null);

  const tags = faqTags(faqs);
  const visible = filterFaqs(faqs, { query, tag: selectedTag });

  return (
    <div className="mt-6 space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <label className="block flex-1 min-w-56 text-sm">
          <span className="sr-only">Search FAQs</span>
          <input
            type="search"
            placeholder="Search FAQs"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
          />
        </label>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedTag(null)}
            className={
              selectedTag === null
                ? "rounded-md bg-foreground px-2.5 py-1 text-xs font-medium text-background"
                : "rounded-md border border-black/15 px-2.5 py-1 text-xs font-medium hover:bg-black/5 dark:border-white/20"
            }
          >
            All
          </button>
          {tags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setSelectedTag(tag)}
              className={
                selectedTag === tag
                  ? "rounded-md bg-foreground px-2.5 py-1 text-xs font-medium text-background"
                  : "rounded-md border border-black/15 px-2.5 py-1 text-xs font-medium hover:bg-black/5 dark:border-white/20"
              }
            >
              {tag}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="text-sm text-black/60 dark:text-white/60">
          No matching FAQs found.
        </p>
      ) : (
        <ul className="divide-y divide-black/10 rounded-lg border border-black/10 dark:divide-white/10 dark:border-white/15">
          {visible.map((faq) => {
            const expanded = openId === faq.id;
            return (
              <li key={faq.id} className="p-4">
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setOpenId(expanded ? null : faq.id)}
                  className="flex w-full items-center justify-between gap-4 text-left"
                >
                  <span className="font-medium text-sm">{faq.title}</span>
                  <span className="shrink-0 rounded bg-black/5 px-2 py-0.5 text-xs text-black/60 dark:bg-white/10 dark:text-white/60">
                    {faq.tag}
                  </span>
                </button>
                {expanded ? (
                  <div className="mt-2 space-y-2">
                    <p className="text-sm text-black/75 dark:text-white/75">
                      {faq.body}
                    </p>
                    <Link
                      href={`/support/faqview?id=${encodeURIComponent(faq.id)}`}
                      className="inline-block text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                    >
                      Open Article
                    </Link>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

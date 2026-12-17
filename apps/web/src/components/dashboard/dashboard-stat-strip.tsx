import Link from "next/link";

export type DashboardStatCard = {
  label: string;
  value: string;
  detail?: string;
  href?: string;
  tone?: "default" | "accent" | "warning" | "success";
};

const TONE_VALUE_CLASS: Record<NonNullable<DashboardStatCard["tone"]>, string> = {
  default: "text-foreground",
  accent: "text-blue-600 dark:text-blue-400",
  warning: "text-red-600 dark:text-red-400",
  success: "text-green-700 dark:text-green-400",
};

export function DashboardStatStrip({
  cards,
}: {
  cards: DashboardStatCard[];
}) {
  return (
    <section
      aria-label="At-a-glance summary"
      className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4"
    >
      {cards.map((card) => {
        const valueClass = TONE_VALUE_CLASS[card.tone ?? "default"];
        const content = (
          <>
            <p className="text-xs font-medium uppercase tracking-wide text-black/60 dark:text-white/60">
              {card.label}
            </p>
            <p className={`mt-1 text-2xl font-semibold tracking-tight ${valueClass}`}>
              {card.value}
            </p>
            {card.detail ? (
              <p className="mt-1 text-xs text-black/60 dark:text-white/60">
                {card.detail}
              </p>
            ) : null}
          </>
        );

        if (card.href) {
          return (
            <Link
              key={card.label}
              href={card.href}
              className="block rounded-lg border border-black/10 p-4 transition-colors hover:bg-black/[0.03] dark:border-white/15 dark:hover:bg-white/[0.04]"
            >
              {content}
            </Link>
          );
        }

        return (
          <div
            key={card.label}
            className="rounded-lg border border-black/10 p-4 dark:border-white/15"
          >
            {content}
          </div>
        );
      })}
    </section>
  );
}

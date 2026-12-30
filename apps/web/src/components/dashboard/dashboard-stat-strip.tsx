import Link from "next/link";

export type DashboardStatCard = {
  label: string;
  value: string;
  detail?: string;
  href?: string;
  tone?: "default" | "accent" | "warning" | "danger" | "success";
};

const TONE_VALUE_CLASS: Record<
  NonNullable<DashboardStatCard["tone"]>,
  string
> = {
  default: "text-foreground",
  accent: "text-accent",
  warning: "text-warning",
  danger: "text-danger",
  success: "text-success",
};

const TONE_DOT_CLASS: Record<NonNullable<DashboardStatCard["tone"]>, string> = {
  default: "bg-muted/50",
  accent: "bg-accent",
  warning: "bg-warning",
  danger: "bg-danger",
  success: "bg-success",
};

export function DashboardStatStrip({
  cards,
}: {
  cards: DashboardStatCard[];
}) {
  return (
    <section
      aria-label="At-a-glance summary"
      className="mt-5 grid grid-cols-2 gap-3.5 sm:grid-cols-4"
    >
      {cards.map((card) => {
        const tone = card.tone ?? "default";
        const valueClass = TONE_VALUE_CLASS[tone];
        const dotClass = TONE_DOT_CLASS[tone];
        const content = (
          <>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">
                {card.label}
              </p>
              <span
                aria-hidden="true"
                className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`}
              />
            </div>
            <p
              className={`mt-2.5 text-[28px] font-semibold leading-none tracking-tight tabular-nums ${valueClass}`}
            >
              {card.value}
            </p>
            {card.detail ? (
              <p className="mt-2 text-xs text-muted">{card.detail}</p>
            ) : null}
          </>
        );

        if (card.href) {
          return (
            <Link
              key={card.label}
              href={card.href}
              className="ui-card block p-4 transition-all duration-150 hover:border-border-strong hover:bg-surface-muted/40"
            >
              {content}
            </Link>
          );
        }

        return (
          <div key={card.label} className="ui-card p-4">
            {content}
          </div>
        );
      })}
    </section>
  );
}

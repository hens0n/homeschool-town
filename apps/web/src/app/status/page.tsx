import Link from "next/link";
import { sql } from "drizzle-orm";
import { db } from "@/db/client";

async function checkDatabaseHealth(): Promise<boolean> {
  try {
    await db.execute(sql`SELECT 1`);
    return true;
  } catch {
    return false;
  }
}

export default async function StatusPage() {
  const dbOk = await checkDatabaseHealth();
  const checkedAt = new Date().toISOString();

  const services = [
    { name: "Web Application", ok: true },
    { name: "Database", ok: dbOk },
    { name: "Online Assessment Engine", ok: dbOk },
    { name: "eTextbook Reader", ok: true },
  ];

  const allOperational = services.every((s) => s.ok);

  return (
    <div className="mx-auto min-h-screen max-w-3xl bg-background px-6 py-12 text-foreground">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            System Status
          </h1>
          <p className="mt-1 text-sm text-black/60 dark:text-white/60">
            Homeschool Town service availability
          </p>
        </div>
        <Link
          href="/auth"
          className="text-sm font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          Back to Sign In
        </Link>
      </div>

      <div
        role="status"
        className={
          allOperational
            ? "mt-6 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 dark:border-emerald-700/60 dark:bg-emerald-950/40 dark:text-emerald-200"
            : "mt-6 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200"
        }
      >
        {allOperational
          ? "All Systems Operational"
          : "Partial Service Disruption Detected"}
      </div>

      <ul className="mt-6 divide-y divide-black/10 rounded-lg border border-black/10 text-sm dark:divide-white/10 dark:border-white/15">
        {services.map((service) => (
          <li
            key={service.name}
            className="flex items-center justify-between px-4 py-3"
          >
            <span className="font-medium">{service.name}</span>
            <span
              className={
                service.ok
                  ? "rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300"
                  : "rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-800 dark:bg-red-900/40 dark:text-red-300"
              }
            >
              {service.ok ? "Operational" : "Degraded"}
            </span>
          </li>
        ))}
      </ul>

      <section className="mt-8">
        <h2 className="text-base font-semibold tracking-tight">
          Recent Incident History
        </h2>
        <p className="mt-2 text-sm text-black/60 dark:text-white/60">
          No active incidents. Last checked {checkedAt.slice(0, 19).replace("T", " ")} UTC.
        </p>
      </section>
    </div>
  );
}

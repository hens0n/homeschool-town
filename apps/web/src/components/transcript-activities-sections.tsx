import { extracurricularCategoryLabel } from "@/domain/records";
import {
  honorLevelLabel,
  type GroupedTranscriptActivitiesSummary,
} from "@/domain/transcript-activities";
import type { TranscriptHonorItem } from "@/server/transcript";

type ServiceProgress = {
  loggedHours: number;
  verifiedHours: number;
  targetHours: number | null;
  remainingHours: number | null;
  percentComplete: number | null;
  met: boolean;
};

export function TranscriptActivitiesSections({
  activitiesSummary,
  serviceProgress,
  honors,
}: {
  activitiesSummary: GroupedTranscriptActivitiesSummary;
  serviceProgress?: ServiceProgress;
  honors: TranscriptHonorItem[];
}) {
  const hasService = activitiesSummary.communityService.length > 0;
  const hasExtras = activitiesSummary.extracurriculars.length > 0;
  const hasHonors = honors.length > 0;

  if (!hasService && !hasExtras && !hasHonors) {
    return null;
  }

  return (
    <div className="mt-6 space-y-6 border-t border-black/10 pt-5 dark:border-white/15">
      {hasService ? (
        <section className="break-inside-avoid">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-black/10 pb-1.5 dark:border-white/15">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-black/70 dark:text-white/70">
              Community Service
            </h2>
            <div className="flex flex-wrap gap-4 text-xs text-black/60 dark:text-white/60">
              <span className="tabular-nums">
                Total:{" "}
                <strong className="text-foreground">
                  {activitiesSummary.totalVolunteerHours.toFixed(1)}h
                </strong>
                {serviceProgress?.targetHours != null
                  ? ` / ${serviceProgress.targetHours.toFixed(1)}h goal`
                  : ""}
              </span>
              <span className="tabular-nums">
                Verified: {activitiesSummary.verifiedVolunteerHours.toFixed(1)}h
              </span>
            </div>
          </div>
          <table className="mt-2 w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-black/10 text-left text-xs text-black/60 dark:border-white/15 dark:text-white/60">
                <th className="py-1.5 pr-4 font-medium">Activity &amp; Organization</th>
                <th className="py-1.5 pr-4 font-medium">Role</th>
                <th className="py-1.5 pr-4 font-medium">Grades</th>
                <th className="py-1.5 pr-4 font-medium">Status</th>
                <th className="py-1.5 text-right font-medium">Hours</th>
              </tr>
            </thead>
            <tbody>
              {activitiesSummary.communityService.map((row) => (
                <tr
                  key={row.key}
                  className="border-b border-black/5 dark:border-white/10"
                >
                  <td className="py-1.5 pr-4">
                    <div className="font-medium">{row.activity}</div>
                    {row.organization ? (
                      <div className="text-xs text-black/60 dark:text-white/60">
                        {row.organization}
                      </div>
                    ) : null}
                  </td>
                  <td className="py-1.5 pr-4 text-xs">
                    {row.positionRole ?? "—"}
                  </td>
                  <td className="py-1.5 pr-4 text-xs tabular-nums">
                    {row.gradeSpan}
                  </td>
                  <td className="py-1.5 pr-4 text-xs">
                    {row.allVerified
                      ? "Verified"
                      : row.verifiedHours > 0
                        ? `${row.verifiedHours.toFixed(1)}h verified`
                        : "Logged"}
                  </td>
                  <td className="py-1.5 text-right tabular-nums">
                    {row.totalHours.toFixed(1)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      {hasExtras ? (
        <section className="break-inside-avoid">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-black/10 pb-1.5 dark:border-white/15">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-black/70 dark:text-white/70">
              Extracurricular Activities
            </h2>
            <span className="text-xs text-black/60 dark:text-white/60 tabular-nums">
              Total: {activitiesSummary.totalExtracurricularHours.toFixed(1)}h
            </span>
          </div>
          <table className="mt-2 w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-black/10 text-left text-xs text-black/60 dark:border-white/15 dark:text-white/60">
                <th className="py-1.5 pr-4 font-medium">Activity &amp; Organization</th>
                <th className="py-1.5 pr-4 font-medium">Category</th>
                <th className="py-1.5 pr-4 font-medium">Role / Leadership</th>
                <th className="py-1.5 pr-4 font-medium">Grades</th>
                <th className="py-1.5 text-right font-medium">Hours</th>
              </tr>
            </thead>
            <tbody>
              {activitiesSummary.extracurriculars.map((row) => (
                <tr
                  key={row.key}
                  className="border-b border-black/5 dark:border-white/10"
                >
                  <td className="py-1.5 pr-4">
                    <div className="font-medium">{row.activity}</div>
                    {row.organization ? (
                      <div className="text-xs text-black/60 dark:text-white/60">
                        {row.organization}
                      </div>
                    ) : null}
                  </td>
                  <td className="py-1.5 pr-4 text-xs text-black/60 dark:text-white/60">
                    {extracurricularCategoryLabel(row.category)}
                  </td>
                  <td className="py-1.5 pr-4 text-xs">
                    {row.positionRole ?? "—"}
                  </td>
                  <td className="py-1.5 pr-4 text-xs tabular-nums">
                    {row.gradeSpan}
                  </td>
                  <td className="py-1.5 text-right tabular-nums">
                    {row.totalHours.toFixed(1)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      {hasHonors ? (
        <section className="break-inside-avoid">
          <div className="border-b border-black/10 pb-1.5 dark:border-white/15">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-black/70 dark:text-white/70">
              Honors, Awards &amp; Recognition
            </h2>
          </div>
          <table className="mt-2 w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-black/10 text-left text-xs text-black/60 dark:border-white/15 dark:text-white/60">
                <th className="py-1.5 pr-4 font-medium">Award / Honor</th>
                <th className="py-1.5 pr-4 font-medium">Organization</th>
                <th className="py-1.5 pr-4 font-medium">Level</th>
                <th className="py-1.5 text-right font-medium">Grade / Date</th>
              </tr>
            </thead>
            <tbody>
              {honors.map((h) => (
                <tr
                  key={h.id}
                  className="border-b border-black/5 dark:border-white/10"
                >
                  <td className="py-1.5 pr-4">
                    <div className="font-medium">{h.title}</div>
                    {h.notes ? (
                      <div className="text-xs text-black/60 dark:text-white/60">
                        {h.notes}
                      </div>
                    ) : null}
                  </td>
                  <td className="py-1.5 pr-4 text-xs text-black/60 dark:text-white/60">
                    {h.organization ?? "—"}
                  </td>
                  <td className="py-1.5 pr-4 text-xs">
                    {honorLevelLabel(h.level)}
                  </td>
                  <td className="py-1.5 text-right text-xs tabular-nums">
                    {[
                      h.gradeLevel != null ? `Grade ${h.gradeLevel}` : null,
                      h.awardDate,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}
    </div>
  );
}

import { requireParent } from "@/auth/session";
import { AppShell } from "@/components/app-shell";
import { CompliancePacketWorkspace } from "@/components/compliance-packet-workspace";
import { RecordsSubnav } from "@/components/records-subnav";
import { formatISODate } from "@/domain/calendar";
import {
  getCompliancePreset,
  parsePacketSections,
} from "@/domain/compliance-packet";
import { getCompliancePacketData } from "@/server/compliance-packet";

type Props = {
  searchParams: Promise<{
    student?: string;
    year?: string;
    preset?: string;
    sections?: string;
    targetDays?: string;
  }>;
};

function parsePositiveInt(raw: string | undefined): number | null {
  if (!raw) return null;
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.round(num);
}

export default async function CompliancePacketPage({ searchParams }: Props) {
  const session = await requireParent();
  const params = await searchParams;
  const preset = getCompliancePreset(params.preset);
  const initialSections = parsePacketSections(params.sections);
  const targetDaysOverride = parsePositiveInt(params.targetDays);

  const data = await getCompliancePacketData(session.userId, {
    studentId: params.student ?? null,
    schoolYearId: params.year ?? null,
    presetId: preset.id,
    targetDays: targetDaysOverride,
    includeFileData: false,
  });

  const weightedGpa =
    data.transcript.cumulativeWeightedGpa != null
      ? `${data.transcript.cumulativeWeightedGpa.toFixed(2)} W`
      : null;
  const unweightedGpa =
    data.transcript.cumulativeUnweightedGpa != null
      ? `${data.transcript.cumulativeUnweightedGpa.toFixed(2)} UW`
      : data.transcript.yearGpa != null
        ? data.transcript.yearGpa.toFixed(2)
        : null;

  return (
    <AppShell active="records">
      <RecordsSubnav
        active="packet"
        studentId={data.selectedStudent?.id ?? null}
      />
      <div className="mt-5">
        <CompliancePacketWorkspace
          householdName={data.household?.name ?? "Homeschool Academy"}
          generatedDateISO={formatISODate(new Date())}
          students={data.students.map((s) => ({ id: s.id, name: s.name }))}
          selectedStudentId={data.selectedStudent?.id ?? null}
          schoolYears={data.schoolYears}
          selectedSchoolYearId={data.selectedSchoolYear?.id ?? null}
          initialPresetId={preset.id}
          initialSections={initialSections}
          attendance={{
            presentDays: data.attendance.summary.presentDays,
            targetDaysDefault: data.targetDays,
            totalHours: data.attendance.summary.totalHours,
            sickDays: data.attendance.summary.sickDays,
            holidayDays: data.attendance.summary.holidayDays,
            fieldTripDays: data.trips.items.length,
          }}
          transcript={{
            courseCount: data.transcript.courses.length,
            weightedGpa,
            unweightedGpa,
            totalCredits: data.transcript.totalCreditsEarned,
          }}
          reading={{
            totalBooks: data.reading.summary.totalBooks,
            totalPages: data.reading.summary.totalPages,
            totalHours: data.reading.summary.totalHours,
          }}
          tripsAndService={{
            tripCount: data.trips.items.length,
            tripHours: data.trips.totalHours,
            activityCount: data.activities.items.length,
            volunteerHours: data.activities.volunteerHours,
            verifiedServiceHours: data.activities.verifiedVolunteerHours,
            honorsCount: data.honors.length,
          }}
          samples={data.samples.map((s) => ({
            id: s.id,
            title: s.title,
            category: s.category,
            sampleDate: s.sampleDate,
            courseTitle: s.courseTitle,
            hasUploadedFile: s.hasUploadedFile,
            attachmentName: s.attachmentName,
          }))}
        />
      </div>
    </AppShell>
  );
}

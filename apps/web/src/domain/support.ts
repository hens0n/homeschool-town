export type SupportFaq = {
  id: string;
  title: string;
  tag: string;
  updatedAt: string;
  summary: string;
  body: string;
};

export type WalkthroughVideo = {
  id: string;
  title: string;
  duration: string;
  summary: string;
};

export const SUPPORT_FAQS: SupportFaq[] = [
  {
    id: "review-online-assessments",
    title: "How to review and grade online assessments",
    tag: "Assessments",
    updatedAt: "2026-09-22",
    summary:
      "Open Ready for Review under Assignments, click Grade or Review, adjust points or comments, and click Submit Grade.",
    body: "When a student submits an online assessment, it appears under Assignments → Ready for Review. Click Grade to inspect each answer, toggle Incorrect Answers Only, add parent comments, and click Submit Grade to update the gradebook.",
  },
  {
    id: "grant-retake",
    title: "How to grant a student a retake",
    tag: "Assessments",
    updatedAt: "2026-09-25",
    summary:
      "Open Grade Assessment for the attempt and click Grant Retake to issue a fresh incomplete attempt.",
    body: "From any answered or skipped assessment review page, click Grant Retake and confirm. A fresh Incomplete taking is created under the student's Available Assessments without exposing previous answers.",
  },
  {
    id: "reschedule-late-lessons",
    title: "How to catch up or reschedule lessons on the calendar",
    tag: "Calendar",
    updatedAt: "2026-10-03",
    summary:
      "Use Reschedule Tools on the Calendar header or the lesson chip actions menu to shift dates.",
    body: "Open Calendar and click Reschedule Tools to catch up late lessons, shift completed courses early, move lessons to a new school day, or shift a single course. You can also click the actions menu on any lesson chip to move it to the next day or pick a new date.",
  },
  {
    id: "edit-grade-settings",
    title: "How to configure course credits and grade weights",
    tag: "Gradebook",
    updatedAt: "2026-10-12",
    summary:
      "Open a course in Gradebook and click Grade Settings to edit credits, scale, and category weights.",
    body: "On any course gradebook page, click Grade Settings to update credits, select a 10-point or 7-point scale, and adjust Evaluations and Practice weights so they total 100%.",
  },
  {
    id: "generate-transcript",
    title: "How to generate and print a student transcript",
    tag: "Profile",
    updatedAt: "2026-11-01",
    summary:
      "Open Profile, click Generate Transcript, enter the school name, student, and date range, then click Print.",
    body: "From Parent Profile, click Generate Transcript in the My Students section. Enter your school name, choose a student, and pick start and end dates to open a print-ready transcript showing course grades, credits earned, and cumulative GPA.",
  },
];

export const WALKTHROUGH_VIDEOS: WalkthroughVideo[] = [
  {
    id: "getting-started",
    title: "Getting Started",
    duration: "3:15",
    summary: "Tour of the Parent dashboard, student filter, and primary navigation.",
  },
  {
    id: "calendar-and-reschedule",
    title: "Calendar & Reschedule Tools",
    duration: "4:10",
    summary: "Using Month, Week, Day, and Agenda views plus bulk rescheduling.",
  },
  {
    id: "taking-quizzes-and-tests",
    title: "Taking Quizzes and Tests",
    duration: "2:45",
    summary: "How students start, review, and submit online assessments.",
  },
  {
    id: "grading-and-gradebook",
    title: "Grading & Gradebook Export",
    duration: "3:50",
    summary: "Grading submissions, editing scores inline, and exporting CSV.",
  },
];

export function faqTags(faqs: SupportFaq[]): string[] {
  return [...new Set(faqs.map((faq) => faq.tag))].sort();
}

export function filterFaqs(
  faqs: SupportFaq[],
  filter: { query: string; tag: string | null },
): SupportFaq[] {
  const needle = filter.query.trim().toLowerCase();
  return faqs.filter((faq) => {
    if (filter.tag && faq.tag !== filter.tag) return false;
    if (!needle) return true;
    return (
      faq.title.toLowerCase().includes(needle) ||
      faq.summary.toLowerCase().includes(needle) ||
      faq.body.toLowerCase().includes(needle)
    );
  });
}

export function findFaqById(
  id: string | null | undefined,
): SupportFaq | null {
  if (!id) return null;
  return SUPPORT_FAQS.find((faq) => faq.id === id) ?? null;
}

export function filterWalkthroughVideos(
  videos: WalkthroughVideo[],
  query: string,
): WalkthroughVideo[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return videos;
  return videos.filter(
    (video) =>
      video.title.toLowerCase().includes(needle) ||
      video.summary.toLowerCase().includes(needle),
  );
}

export function validateSupportTicket(input: {
  subject: string;
  description: string;
  supportType: string;
}): { ok: true } | { ok: false; error: string } {
  if (!input.subject.trim()) {
    return { ok: false, error: "Subject is required" };
  }
  if (!input.description.trim()) {
    return { ok: false, error: "Description is required" };
  }
  if (!input.supportType.trim()) {
    return { ok: false, error: "Select a support type" };
  }
  return { ok: true };
}

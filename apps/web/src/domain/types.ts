export type HouseholdId = string & { readonly brand: "HouseholdId" };
export type UserId = string & { readonly brand: "UserId" };
export type CourseId = string & { readonly brand: "CourseId" };
export type LessonId = string & { readonly brand: "LessonId" };
export type AssignmentId = string & { readonly brand: "AssignmentId" };
export type AssignmentTakingId = string & { readonly brand: "AssignmentTakingId" };
export type QuestionId = string & { readonly brand: "QuestionId" };

export type UserRole = "parent" | "student";

export type AssignmentTakingFlow = "OnlineAssessment" | "EcontentTask" | "Other";

export type AssignmentTakingStatus =
  | "Incomplete"
  | "Submitted"
  | "Done"
  | "Skipped"
  | "Locked";

export type AssignmentsTab =
  | "ready_for_review"
  | "skipped"
  | "completed"
  | "future"
  | "late";

export type StudentAllAssignmentsTab = "completed" | "future" | "late";

export type GradebookTab = "graded" | "ungraded" | "skipped";
export {
  createCourseForParent,
  updateCourseForParent,
  updateCourseStatusForParent,
} from "@/server/courses/course-mutations";
export {
  createLessonForParent,
  deleteLessonForParent,
  saveCoursePlanForParent,
  setLessonSkippedState,
  updateLessonForParent,
} from "@/server/courses/lesson-mutations";
export {
  completeAllAssignmentsOnLesson,
  createAssignmentForLesson,
  deleteAssignmentForParent,
  updateAssignmentForParent,
} from "@/server/courses/assignment-mutations";

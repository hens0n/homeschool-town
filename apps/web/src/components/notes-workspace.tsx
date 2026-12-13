"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  countUnreadNoteAlerts,
  emptyNotesMessage,
  filterNotes,
  type NoteCourseOption,
  type NoteItem,
  type NoteTag,
} from "@/domain/notes";
import {
  createNoteAction,
  createNoteTagAction,
  deleteNoteAction,
  markNoteAlertReadAction,
} from "@/server/notes-actions";

type NotesWorkspaceProps = {
  notes: NoteItem[];
  tags: NoteTag[];
  courses: NoteCourseOption[];
  fixedCourseId?: string;
  fixedLessonId?: string;
  showPrint?: boolean;
};

export function NotesWorkspace({
  notes,
  tags,
  courses,
  fixedCourseId,
  fixedLessonId,
  showPrint = false,
}: NotesWorkspaceProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(
    fixedCourseId ?? null,
  );
  const [selectedTagId, setSelectedTagId] = useState<string | null>(null);

  const [showTagInput, setShowTagInput] = useState(false);
  const [newTagName, setNewTagName] = useState("");
  const [tagError, setTagError] = useState<string | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [formCourseId, setFormCourseId] = useState<string>(fixedCourseId ?? "");
  const [formLessonId, setFormLessonId] = useState<string>(fixedLessonId ?? "");
  const [formTagIds, setFormTagIds] = useState<string[]>([]);
  const [formEnableAlert, setFormEnableAlert] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [isPending, startTransition] = useTransition();

  const activeCourseId = fixedCourseId ?? selectedCourseId;
  const scopedNotes = fixedLessonId
    ? notes.filter((n) => n.lessonId === fixedLessonId)
    : notes;
  const visibleNotes = filterNotes(scopedNotes, {
    query,
    courseId: activeCourseId,
    tagId: selectedTagId,
  });

  const activeFormCourse = courses.find((c) => c.id === formCourseId) ?? null;
  const unreadAlertCount = countUnreadNoteAlerts(scopedNotes);
  const exportHref = activeCourseId
    ? `/notes/export?courseId=${encodeURIComponent(activeCourseId)}`
    : "/notes/export";

  function openNewNoteDialog() {
    setTitle("");
    setBody("");
    setFormCourseId(fixedCourseId ?? selectedCourseId ?? "");
    setFormLessonId(fixedLessonId ?? "");
    setFormTagIds([]);
    setFormEnableAlert(false);
    setFormError(null);
    setDialogOpen(true);
  }

  function toggleFormTag(tagId: string) {
    setFormTagIds((prev) =>
      prev.includes(tagId)
        ? prev.filter((id) => id !== tagId)
        : [...prev, tagId],
    );
  }

  function handleAddTag(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newTagName.trim();
    if (!trimmed) {
      setTagError("Tag name is required");
      return;
    }
    setTagError(null);
    startTransition(async () => {
      try {
        await createNoteTagAction({ name: trimmed });
        setNewTagName("");
        setShowTagInput(false);
        router.refresh();
      } catch (err) {
        setTagError(err instanceof Error ? err.message : "Could not add tag");
      }
    });
  }

  function handleCreateNote(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setFormError("Title is required");
      return;
    }
    setFormError(null);
    const resolvedCourseId = fixedCourseId ?? (formCourseId || null);
    const resolvedLessonId = resolvedCourseId && formLessonId ? formLessonId : null;
    startTransition(async () => {
      try {
        await createNoteAction({
          title: title.trim(),
          body,
          courseId: resolvedCourseId,
          lessonId: resolvedLessonId,
          tagIds: formTagIds,
          enableAlert: formEnableAlert,
        });
        setDialogOpen(false);
        router.refresh();
      } catch (err) {
        setFormError(err instanceof Error ? err.message : "Could not save note");
      }
    });
  }

  function handleDeleteNote(note: NoteItem) {
    startTransition(async () => {
      await deleteNoteAction(note.id, note.courseId);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          aria-label="Search Notes"
          placeholder="Search Notes"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-64 rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
        />
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {showPrint ? (
            <>
              <a
                href={exportHref}
                className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
              >
                Export Notes
              </a>
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
              >
                Print
              </button>
            </>
          ) : null}
          <button
            type="button"
            onClick={openNewNoteDialog}
            className="rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background hover:opacity-90"
          >
            New Note
          </button>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-[220px_1fr]">
        <aside className="space-y-6">
          {!fixedCourseId ? (
            <section aria-label="Course filter">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-black/50 dark:text-white/50">
                Courses
              </h2>
              <ul className="mt-2 space-y-1 text-sm">
                <li>
                  <button
                    type="button"
                    onClick={() => setSelectedCourseId(null)}
                    aria-pressed={selectedCourseId === null}
                    className={
                      selectedCourseId === null
                        ? "w-full rounded-md bg-black/5 px-2.5 py-1.5 text-left font-medium dark:bg-white/10"
                        : "w-full rounded-md px-2.5 py-1.5 text-left text-black/70 hover:bg-black/5 dark:text-white/70 dark:hover:bg-white/10"
                    }
                  >
                    All Notes
                  </button>
                </li>
                {courses.map((course) => (
                  <li key={course.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedCourseId(course.id)}
                      aria-pressed={selectedCourseId === course.id}
                      className={
                        selectedCourseId === course.id
                          ? "w-full rounded-md bg-black/5 px-2.5 py-1.5 text-left font-medium dark:bg-white/10"
                          : "w-full rounded-md px-2.5 py-1.5 text-left text-black/70 hover:bg-black/5 dark:text-white/70 dark:hover:bg-white/10"
                      }
                    >
                      {course.title}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section aria-label="Tags">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-black/50 dark:text-white/50">
                Tags
              </h2>
              <button
                type="button"
                onClick={() => {
                  setShowTagInput((prev) => !prev);
                  setTagError(null);
                }}
                className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                Add
              </button>
            </div>

            {showTagInput ? (
              <form onSubmit={handleAddTag} className="mt-2 flex gap-1.5">
                <input
                  type="text"
                  aria-label="New tag name"
                  placeholder="Tag name"
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                  className="min-w-0 flex-1 rounded-md border border-black/15 bg-background px-2 py-1 text-xs dark:border-white/20"
                />
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-md bg-foreground px-2.5 py-1 text-xs font-medium text-background disabled:opacity-50"
                >
                  Save Tag
                </button>
              </form>
            ) : null}
            {tagError ? (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                {tagError}
              </p>
            ) : null}

            {tags.length === 0 ? (
              <p className="mt-2 text-xs text-black/50 dark:text-white/50">
                No tags yet
              </p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {tags.map((tag) => {
                  const active = selectedTagId === tag.id;
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        setSelectedTagId(active ? null : tag.id)
                      }
                      className={
                        active
                          ? "rounded-full bg-foreground px-2.5 py-0.5 text-xs font-medium text-background"
                          : "rounded-full border border-black/15 px-2.5 py-0.5 text-xs text-black/70 hover:bg-black/5 dark:border-white/20 dark:text-white/70 dark:hover:bg-white/10"
                      }
                    >
                      {tag.name}
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </aside>

        <section aria-label="Notes list" id="printTarget">
          {unreadAlertCount > 0 ? (
            <div
              role="status"
              className="mb-3 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200"
            >
              {unreadAlertCount} unread note{" "}
              {unreadAlertCount === 1 ? "alert" : "alerts"}
            </div>
          ) : null}
          {visibleNotes.length === 0 ? (
            <p className="rounded-lg border border-dashed border-black/15 px-6 py-10 text-center text-sm text-black/60 dark:border-white/15 dark:text-white/60">
              {emptyNotesMessage()}
            </p>
          ) : (
            <ul className="space-y-3">
              {visibleNotes.map((note) => (
                <li
                  key={note.id}
                  className="rounded-lg border border-black/10 p-4 dark:border-white/15"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold">{note.title}</h3>
                        {note.enableAlert && !note.alertRead ? (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                            Alert
                          </span>
                        ) : null}
                      </div>
                      {note.courseTitle || note.lessonTitle ? (
                        <p className="mt-0.5 text-xs text-black/60 dark:text-white/60">
                          {[note.courseTitle, note.lessonTitle]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-3">
                      {note.enableAlert && !note.alertRead ? (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => {
                            startTransition(async () => {
                              await markNoteAlertReadAction(
                                note.id,
                                note.courseId,
                              );
                              router.refresh();
                            });
                          }}
                          className="text-xs font-medium text-blue-600 hover:underline disabled:opacity-50 dark:text-blue-400"
                        >
                          Mark Alert Read
                        </button>
                      ) : null}
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleDeleteNote(note)}
                        className="text-xs font-medium text-red-600 hover:underline disabled:opacity-50 dark:text-red-400"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                  {note.body ? (
                    <p className="mt-2 whitespace-pre-wrap text-sm text-black/80 dark:text-white/80">
                      {note.body}
                    </p>
                  ) : null}
                  {note.tags.length > 0 ? (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {note.tags.map((tag) => (
                        <span
                          key={tag.id}
                          className="rounded-full bg-black/5 px-2 py-0.5 text-xs text-black/70 dark:bg-white/10 dark:text-white/70"
                        >
                          {tag.name}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {dialogOpen ? (
        <div
          role="dialog"
          aria-label="Add New Note"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-lg rounded-lg border border-black/15 bg-background p-6 shadow-lg dark:border-white/20">
            <h2 className="text-lg font-semibold tracking-tight">
              Add New Note
            </h2>
            <form onSubmit={handleCreateNote} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="note-title"
                  className="block text-sm font-medium"
                >
                  Title
                </label>
                <input
                  id="note-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                />
              </div>

              <div>
                <label
                  htmlFor="note-body"
                  className="block text-sm font-medium"
                >
                  Text
                </label>
                <textarea
                  id="note-body"
                  rows={4}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                />
              </div>

              {!fixedCourseId ? (
                <div>
                  <label
                    htmlFor="note-course"
                    className="block text-sm font-medium"
                  >
                    Select a Course
                  </label>
                  <select
                    id="note-course"
                    value={formCourseId}
                    onChange={(e) => {
                      setFormCourseId(e.target.value);
                      setFormLessonId("");
                    }}
                    className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                  >
                    <option value="">No course</option>
                    {courses.map((course) => (
                      <option key={course.id} value={course.id}>
                        {course.title}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              {activeFormCourse && activeFormCourse.lessons.length > 0 ? (
                <div>
                  <label
                    htmlFor="note-lesson"
                    className="block text-sm font-medium"
                  >
                    Select a Lesson
                  </label>
                  <select
                    id="note-lesson"
                    value={formLessonId}
                    onChange={(e) => setFormLessonId(e.target.value)}
                    className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                  >
                    <option value="">No lesson</option>
                    {activeFormCourse.lessons.map((lesson) => (
                      <option key={lesson.id} value={lesson.id}>
                        {lesson.title}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              {tags.length > 0 ? (
                <fieldset>
                  <legend className="text-sm font-medium">Select Tags</legend>
                  <div className="mt-2 flex flex-wrap gap-3">
                    {tags.map((tag) => (
                      <label
                        key={tag.id}
                        className="flex items-center gap-1.5 text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={formTagIds.includes(tag.id)}
                          onChange={() => toggleFormTag(tag.id)}
                        />
                        {tag.name}
                      </label>
                    ))}
                  </div>
                </fieldset>
              ) : null}

              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={formEnableAlert}
                  onChange={(e) => setFormEnableAlert(e.target.checked)}
                />
                Enable Alert
              </label>

              {formError ? (
                <p className="text-sm text-red-600 dark:text-red-400">
                  {formError}
                </p>
              ) : null}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDialogOpen(false)}
                  className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background disabled:opacity-50"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}

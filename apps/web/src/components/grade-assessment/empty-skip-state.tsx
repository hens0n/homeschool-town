import Link from "next/link";
import {
  emptySkipGradebookHref,
  emptySkipGradebookLabel,
} from "@/domain/assignments";

type EmptySkipStateProps = {
  courseId: string;
};

export function EmptySkipState({ courseId }: EmptySkipStateProps) {
  return (
    <div className="rounded-lg border border-black/10 bg-black/[0.02] px-6 py-10 text-center dark:border-white/10 dark:bg-white/[0.04]">
      <p className="text-sm font-medium">
        No answers were submitted for this assessment.
      </p>
      <p className="mt-2 text-sm text-black/60 dark:text-white/60">
        You may still set a grade in the{" "}
        <Link
          href={emptySkipGradebookHref(courseId)}
          className="font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          {emptySkipGradebookLabel()}
        </Link>
        .
      </p>
    </div>
  );
}

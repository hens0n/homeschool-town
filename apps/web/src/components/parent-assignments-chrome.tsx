"use client";

import { useState } from "react";
import { parentAssignmentsChromeActions } from "@/domain/assignments";

export function ParentAssignmentsChrome() {
  const [message, setMessage] = useState<string | null>(null);
  const labels = parentAssignmentsChromeActions();

  function handleClick(label: string) {
    if (label === "Clear Done Items") {
      setMessage("No done items to clear.");
      return;
    }
    setMessage(null);
  }

  return (
    <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
      {labels.map((label) => (
        <button
          key={label}
          type="button"
          onClick={() => handleClick(label)}
          className="font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          {label}
        </button>
      ))}
      {message ? (
        <span className="text-black/60 dark:text-white/60" role="status">
          {message}
        </span>
      ) : null}
    </div>
  );
}

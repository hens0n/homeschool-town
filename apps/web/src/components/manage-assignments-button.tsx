"use client";

import { useState } from "react";
import { gradebookManageActions } from "@/domain/manage-assignments";

export function ManageAssignmentsButton() {
  const [managing, setManaging] = useState(false);
  const labels = gradebookManageActions(managing);

  function handleClick(label: string) {
    if (label === "Manage Assignments") {
      setManaging(true);
    } else if (label === "Save" || label === "Cancel") {
      setManaging(false);
    }
  }

  return (
    <div className="mt-3 flex gap-3 text-sm">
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
    </div>
  );
}
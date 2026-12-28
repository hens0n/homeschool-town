export type TakeStep = { kind: "question"; index: number } | { kind: "review" };

export function takeQuestionLabel(index: number, total: number): string {
  return `Question ${index + 1} of ${total}`;
}

export function nextTakeStep(step: TakeStep, total: number): TakeStep {
  if (step.kind === "review") return step;
  if (step.index >= total - 1) return { kind: "review" };
  return { kind: "question", index: step.index + 1 };
}

export function previousTakeStep(step: TakeStep, total: number): TakeStep {
  if (step.kind === "review") {
    return { kind: "question", index: Math.max(0, total - 1) };
  }
  if (step.index <= 0) return step;
  return { kind: "question", index: step.index - 1 };
}

export function takePrimaryAction(
  step: TakeStep,
  total: number,
): "Next Question" | "Review" | "Submit Assessment" {
  if (step.kind === "review") return "Submit Assessment";
  if (total > 0 && step.index >= total - 1) return "Review";
  return "Next Question";
}

export function formatElapsedTimer(elapsedSeconds: number): string {
  const safe = Math.max(0, Math.floor(elapsedSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

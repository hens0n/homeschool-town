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

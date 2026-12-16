export const trainingExerciseStyles = {
  status: {
    pending: "border-l-category-purple",
    completed: "border-l-status-success-border",
    partial: "border-l-status-warning-border",
    empty: "border-l-status-destructive-border",
  },
  header: "flex items-start justify-between gap-2",
  heading: "min-w-0",
  // The block is a fact about the exercise, so it reads like the lines above it, not like a title.
  prescription: "fd-text-interface text-muted-foreground",
  // DS gap: caption token (12/16) is missing; text-xs stands in until the design system has it.
  metadata: "flex flex-wrap gap-x-2 gap-y-1 text-xs text-muted-foreground",
  screenReaderOnly: "sr-only",
  notes: "whitespace-pre-wrap fd-text-interface text-muted-foreground",
} as const;

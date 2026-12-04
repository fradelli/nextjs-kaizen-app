export const trainingPlanExerciseStyles = {
  root: "flex flex-col gap-1 border-l-2 border-l-[var(--fd-color-category-purple-solid)] pl-3",
  title: "text-sm font-medium text-foreground",
  metadata: "flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground",
  screenReaderOnly: "sr-only",
  notesItem: "basis-full",
  notes: "whitespace-pre-wrap text-xs text-muted-foreground",
} as const;

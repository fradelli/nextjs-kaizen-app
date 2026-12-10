export const trainingPlanWorkoutStyles = {
  root: "mx-auto flex w-full max-w-3xl flex-col gap-6 py-6",
  header: "flex flex-col gap-2",
  back: "inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground",
  heading: "flex flex-wrap items-center gap-2",
  title: "fd-text-section",
  metadata: "text-sm text-muted-foreground",
  notes: "whitespace-pre-wrap text-sm text-muted-foreground",
  actions: "flex flex-wrap gap-2",
  exercises: "m-0 flex list-none flex-col gap-3 p-0",
} as const;

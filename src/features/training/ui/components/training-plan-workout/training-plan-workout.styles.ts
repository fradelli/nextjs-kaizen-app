export const trainingPlanWorkoutStyles = {
  // Same layout as the workout screen, which this page shows before the workout starts.
  root: "mx-auto grid w-full max-w-3xl gap-4 py-6 [&_[data-slot=card]]:bg-background",
  header: "sticky top-0 z-[1] grid gap-3 bg-background",
  top: "flex items-start justify-between gap-3",
  tools: "flex max-w-full flex-wrap items-center justify-end gap-1",
  totals: "flex flex-wrap items-center gap-6",
  // The clock of a workout that has not started, as the workout screen shows it.
  timer: "rounded-md bg-surface-elevated px-2 py-1 font-mono text-sm tabular-nums text-status-info",
  notice: "fd-text-interface text-muted-foreground",
  body: "grid gap-4",
  session: "grid gap-3",
  sessionHeader: "flex items-start justify-between gap-3",
  sessionTitle: "fd-text-interface font-semibold text-foreground",
  sessionMetadata: "fd-text-interface text-muted-foreground",
  exercises: "grid gap-4",
} as const;

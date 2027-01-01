export const workoutScreenStyles = {
  // The cards take the background of the page: the design system has no such card surface.
  // While the rest counts, its fixed panel needs room below the last exercise.
  root: "grid gap-4 has-[[data-rest-panel-active]]:pb-[calc(var(--kaizen-rest-panel-height)+1.5rem)] bg-background text-foreground fd-focus-managed outline-none [&_[data-slot=card]]:bg-background",
  // Stays in view, above the drag handles of the exercises.
  header: "sticky top-0 z-20 grid gap-3 bg-background py-2",
  top: "grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3",
  tools: "flex max-w-full flex-wrap items-center justify-end gap-1",
  heading: "flex items-start justify-between gap-3",
  title: "min-w-0 fd-text-interface font-semibold break-words text-foreground",
  // As tall as the pencil, which shows only while the workout can be renamed.
  name: "flex min-h-6 min-w-0 flex-wrap items-center gap-1",
  description: "fd-text-interface text-muted-foreground",
} as const;

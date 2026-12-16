export const trainingPlanWorkoutStyles = {
  // The page column of PageLayout. Its cards take the page background, as on the workout screen:
  // the design system card has no surface that matches the page (DS gap: page card surface).
  root: "mx-auto flex w-full max-w-3xl flex-col gap-6 py-6 [&_[data-slot=card]]:bg-background",
  header: "sticky top-0 z-[1] grid gap-3 bg-background",
  top: "flex items-start justify-between gap-3",
  tools: "flex max-w-full flex-wrap items-center justify-end gap-1",
  // The clock sits on the line of the totals values, under their labels.
  totals: "flex flex-wrap items-end gap-6",
  notice: "fd-text-interface text-muted-foreground",
  body: "grid gap-4",
  session: "grid gap-3",
  sessionHeader: "flex items-start justify-between gap-3",
  sessionTitle: "fd-text-interface font-semibold text-foreground",
  sessionMetadata: "fd-text-interface text-muted-foreground",
  exercises: "grid gap-4",
} as const;

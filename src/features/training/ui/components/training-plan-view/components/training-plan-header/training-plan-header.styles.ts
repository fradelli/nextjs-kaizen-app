export const trainingPlanHeaderStyles = {
  root: "flex flex-col gap-4",
  back: "inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground",
  body: "flex items-start gap-4",
  icon: "flex size-12 shrink-0 items-center justify-center rounded-lg bg-category-yellow-subtle text-category-yellow [&_svg]:size-6",
  content: "flex min-w-0 flex-1 flex-col gap-1",
  heading: "flex flex-wrap items-center gap-2",
  title: "fd-text-display break-words",
  metadata: "flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground",
  activeVersionLink: "underline underline-offset-4 hover:text-foreground",
  actions: "flex shrink-0 items-center gap-1",
} as const;

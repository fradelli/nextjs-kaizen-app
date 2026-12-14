export const trainingPlanCardStyles = {
  // The title link covers the card, so the whole card opens the plan; the menu sits above it.
  root: "relative transition-colors hover:bg-surface-interactive",
  title: "flex flex-wrap items-center gap-2 text-sm break-words",
  link: "fd-focus-managed rounded-sm outline-none after:absolute after:inset-0 after:rounded-[inherit] after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-focus-ring",
  unnamed: "text-muted-foreground",
  actions: "relative z-10",
} as const;

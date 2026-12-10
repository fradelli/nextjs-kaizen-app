export const trainingPlanSessionCardStyles = {
  // The title link covers the card, so the whole card opens the workout page.
  root: "relative",
  link: "flex flex-col gap-1 rounded-sm after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring",
  heading: "flex flex-wrap items-center gap-2",
  metadata: "text-xs text-muted-foreground",
  notes: "whitespace-pre-wrap text-sm text-muted-foreground",
  exercises: "m-0 flex list-decimal flex-col gap-1 pl-5 text-sm",
  dose: "text-muted-foreground",
  footer: "relative z-10",
} as const;

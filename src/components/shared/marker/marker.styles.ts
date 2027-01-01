export const markerStyles = {
  // One size in every screen: 40 px with a 20 px icon, or a letter in the card title size.
  root: "flex size-10 shrink-0 items-center justify-center rounded-md fd-text-card font-semibold [&_svg]:size-5 group-hover/card:ring-1 group-hover/card:ring-border group-hover/card:ring-inset",
  tone: {
    accent: "bg-surface-interactive text-foreground",
    neutral: "bg-surface-elevated text-muted-foreground",
  },
} as const;

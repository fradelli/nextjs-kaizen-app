export const markerStyles = {
  // One size in every screen: 40 px with a 20 px icon, or a letter in the card title size.
  root: "flex size-10 shrink-0 items-center justify-center rounded-md fd-text-card font-semibold [&_svg]:size-5",
  tone: {
    accent: "bg-category-yellow-subtle text-category-yellow",
    neutral: "bg-surface-elevated text-muted-foreground",
  },
} as const;

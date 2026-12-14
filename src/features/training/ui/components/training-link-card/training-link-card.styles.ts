export const trainingLinkCardStyles = {
  // The title link covers the card, so the whole card opens its page; the extras sit above it.
  root: "relative transition-colors hover:bg-surface-interactive",
  marker: {
    accent:
      "size-10 rounded-md bg-category-yellow-subtle text-category-yellow fd-text-card font-semibold",
    neutral: "size-10 rounded-md bg-surface-elevated text-muted-foreground",
  },
  title: "flex flex-wrap items-center gap-2 text-base break-words",
  link: "fd-focus-managed rounded-sm outline-none after:absolute after:inset-0 after:rounded-[inherit] after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-focus-ring",
  muted: "text-muted-foreground",
  extras: "relative z-10 inline-flex items-center gap-1",
  description: "flex flex-wrap items-center gap-x-2 gap-y-1 [&_svg]:size-3.5",
  chevron: "size-4 text-muted-foreground",
} as const;

export const linkCardStyles = {
  // The title link covers the card, so the whole card opens its page. The hover is the one
  // state the design system card has no recipe for yet (DS gap: interactive card).
  root: "relative transition-colors hover:bg-surface-interactive",
  row: "flex items-center gap-3",
  // In the top right corner, whatever the height of the card.
  menu: "self-start",
  content: "flex min-w-0 flex-1 flex-col gap-1",
  heading: "flex flex-wrap items-center gap-2 break-words",
  link: "fd-focus-managed rounded-sm outline-none after:absolute after:inset-0 after:rounded-[inherit] after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-focus-ring",
  muted: "text-muted-foreground",
  // Above the link, so a badge never hides the card's own click target.
  extras: "relative z-10 inline-flex items-center gap-1",
} as const;

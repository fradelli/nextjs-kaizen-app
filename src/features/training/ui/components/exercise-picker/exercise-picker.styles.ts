export const exercisePickerStyles = {
  // A screen of its own on the page background: it covers the menu and has the page column.
  screen:
    "top-0 left-0 flex h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none bg-background p-0 ring-0 max-sm:pb-[max(1rem,env(safe-area-inset-bottom))] sm:max-w-none",
  column: "mx-auto w-full max-w-3xl px-4 sm:px-6",
  top: "flex flex-col gap-3 pt-4 pb-3 sm:pt-6",
  heading: "flex items-center gap-3",
  title: "fd-text-section",
  filters: "grid grid-cols-2 gap-2",
  filter: "min-w-0 justify-between",
  chips: "m-0 flex list-none flex-wrap gap-2 p-0",
  // The tray of `PlanDomainSwitch`.
  tabs: "flex max-w-full gap-1 self-start overflow-x-auto rounded-lg bg-muted p-1",
  status: "fd-text-interface text-muted-foreground",
  // The gutter on both sides keeps the results in line with the search above them.
  scroll: "min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-gutter:stable_both-edges]",
  results: "m-0 flex list-none flex-col gap-2 p-0 pb-4",
  bottom: "border-t border-border bg-background",
  bottomRow: "flex items-center justify-between gap-3 py-3",
} as const;

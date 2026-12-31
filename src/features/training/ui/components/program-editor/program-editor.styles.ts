export const programEditorStyles = {
  // The way back on the left and the page actions on the right, as on the workout screen.
  top: "flex items-start justify-between gap-3",
  tools: "flex max-w-full flex-wrap items-center justify-end gap-1",
  // The view changes inside one page, so it takes focus to announce itself; it is not a control.
  view: "flex flex-col gap-6 outline-none",
  section: "flex flex-col gap-3",
  workouts: "m-0 flex list-none flex-col gap-2 p-0",
  notice: "fd-text-interface text-muted-foreground",
  alert: "flex flex-wrap items-center gap-2",
} as const;

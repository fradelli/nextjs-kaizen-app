/** The columns of the set table, shared by its heading and its rows. */
export const trainingSetRowStyles = {
  unilateral: "grid-cols-[1.5rem_minmax(0,1fr)_repeat(3,minmax(0,1fr))_2rem]",
  columns: "grid gap-1 sm:gap-2",
  bilateral: "grid-cols-[1.5rem_repeat(3,minmax(0,1fr))_var(--set-check,2.75rem)]",
  row: "items-center border-b border-border pb-2",
  badge:
    "flex size-6 items-center justify-center rounded-md bg-surface-interactive text-xs font-semibold",
} as const;

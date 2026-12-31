export const workoutExercisesStyles = {
  root: "grid gap-4",
  list: "m-0 grid list-none gap-4 p-0",
  // The exercise card of the workout screen: a colored edge, the name, and the set table.
  header: "flex items-start gap-2 border-l-2 pl-2",
  heading: "min-w-0 flex-1",
  tools: "flex flex-wrap gap-2 text-xs",
  table: "grid gap-2 fd-text-interface",
  sets: "m-0 grid list-none gap-2 p-0",
  // Leaves the column of the removal that each row has at its end.
  editingHead: "pr-8 [--set-check:1.5rem] sm:[--set-check:2.75rem]",
  editingRow: "grid grid-cols-[minmax(0,1fr)_2rem] [--set-check:1.5rem] sm:[--set-check:2.75rem]",
  // The line under the row goes on below the removal.
  removal: "flex items-center justify-end border-b border-border pb-2",
  rest: "inline-flex items-center gap-1",
  restInput: "w-16",
  input: "min-w-0 px-1 text-center",
} as const;

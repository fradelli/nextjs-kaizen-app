export const nutritionMealCardStyles = {
  // Same column pattern as the set table of the exercise card: one fixed column for the inputs.
  columns: "grid grid-cols-[minmax(0,1fr)_6rem_2.75rem] gap-1 sm:gap-2",
  status: {
    pending: "border-l-category-purple",
    followed_plan: "border-l-status-success-border",
    followed_different: "border-l-status-warning-border",
    skipped: "border-l-status-destructive-border",
  },
} as const;

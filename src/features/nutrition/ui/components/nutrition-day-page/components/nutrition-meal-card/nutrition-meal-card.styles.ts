export const nutritionMealCardStyles = {
  // Native scroll snapping moves between options by swipe; the arrows scroll the same track.
  track:
    "flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain [scrollbar-width:none] motion-safe:scroll-smooth",
  slide: "w-full shrink-0 snap-center snap-always",
  status: {
    open: "border-l-category-purple",
  },
} as const;

export const pageLayoutStyles = {
  // The app shell's main already pads the sides, so the page adds none.
  // The sticky top of a workout has its own space, so its page adds none above it.
  root: "mx-auto flex w-full max-w-3xl flex-col gap-6 py-6 has-[[data-workout-screen]]:pt-0",
} as const;

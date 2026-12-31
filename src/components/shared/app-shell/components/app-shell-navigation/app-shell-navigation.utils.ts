import {
  readTrainingWorkoutOrigin,
  TRAINING_PAGE_HREF,
} from "@/features/training/ui/lib/training-workout-origin/training-workout-origin";

/**
 * The path that decides the current item. A plan workout opened from the training page belongs to
 * that page; every other path stands for itself.
 */
export function resolveAppShellNavigationPathname(
  pathname: string,
  origins: readonly string[],
  workoutOpen: boolean,
): string {
  const openedFromTraining =
    workoutOpen &&
    /^\/programs\/[^/]+$/.test(pathname) &&
    readTrainingWorkoutOrigin(origins.length === 1 ? origins[0] : origins) === "training";
  return openedFromTraining ? TRAINING_PAGE_HREF : pathname;
}

export function isAppShellNavigationItemActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function buildAppShellNavigationHref(href: string, date: string | null): string {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return href;
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return href;
  return `${href}?date=${date}`;
}

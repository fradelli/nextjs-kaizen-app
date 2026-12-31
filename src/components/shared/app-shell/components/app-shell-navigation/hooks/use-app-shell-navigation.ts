"use client";

import { usePathname, useSearchParams } from "next/navigation";

import { TRAINING_WORKOUT_ORIGIN_PARAM } from "@/features/training/ui/lib/training-workout-origin/training-workout-origin";
import { APP_SHELL_NAVIGATION_ITEMS } from "../app-shell-navigation.constants";
import type { UseAppShellNavigationResult } from "../app-shell-navigation.types";
import {
  buildAppShellNavigationHref,
  isAppShellNavigationItemActive,
  resolveAppShellNavigationPathname,
} from "../app-shell-navigation.utils";

export function useAppShellNavigation(): UseAppShellNavigationResult {
  const searchParams = useSearchParams();
  const pathname = resolveAppShellNavigationPathname(
    usePathname(),
    searchParams.getAll(TRAINING_WORKOUT_ORIGIN_PARAM),
    searchParams.has("workout"),
  );
  const date = searchParams.get("date");

  return APP_SHELL_NAVIGATION_ITEMS.map((item) => ({
    ...item,
    isActive: isAppShellNavigationItemActive(pathname, item.href),
    destination: buildAppShellNavigationHref(item.href, date),
  }));
}

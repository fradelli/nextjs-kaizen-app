import { CalendarDays, ClipboardList, Dumbbell, Utensils } from "lucide-react";

import { TRAINING_PAGE_HREF } from "@/features/training/ui/lib/training-workout-origin/training-workout-origin";
import type { AppShellNavigationItem } from "./app-shell-navigation.types";

export const APP_SHELL_NAVIGATION_ITEMS = [
  { href: "/nutrition", labelKey: "nutrition", icon: Utensils },
  { href: TRAINING_PAGE_HREF, labelKey: "trainingPage", icon: Dumbbell },
  { href: "/workout", labelKey: "training", icon: CalendarDays },
  { href: "/programs", labelKey: "plans", icon: ClipboardList },
] as const satisfies readonly AppShellNavigationItem[];

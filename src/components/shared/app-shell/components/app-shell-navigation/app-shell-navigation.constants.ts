import { CalendarDays, ClipboardList, Utensils } from "lucide-react";

import type { AppShellNavigationItem } from "./app-shell-navigation.types";

export const APP_SHELL_NAVIGATION_ITEMS = [
  { href: "/nutrition", labelKey: "nutrition", icon: Utensils },
  { href: "/workout", labelKey: "training", icon: CalendarDays },
  { href: "/plans", labelKey: "plans", icon: ClipboardList },
] as const satisfies readonly AppShellNavigationItem[];

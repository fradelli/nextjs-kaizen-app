import type { LucideIcon } from "lucide-react";

export type AppShellNavigationItem = Readonly<{
  href: `/${string}`;
  labelKey: "nutrition" | "trainingPage" | "training" | "plans";
  icon: LucideIcon;
}>;

export type AppShellNavigationViewItem = AppShellNavigationItem &
  Readonly<{
    isActive: boolean;
    destination: string;
  }>;

export type UseAppShellNavigationResult = readonly AppShellNavigationViewItem[];

import { ControlTooltip } from "@/components/shared/control-tooltip/control-tooltip";
import { useTranslations } from "next-intl";
import { NavigationItem } from "@fradelli/ui/navigation-item";
import Link from "next/link";
import styles from "./app-shell-navigation-links.module.css";
import type { AppShellNavigationLinksProps } from "./app-shell-navigation-links.types";
export function AppShellNavigationLinks({ items }: AppShellNavigationLinksProps) {
  const t = useTranslations("shell");
  return (
    <nav className={styles.navigation} aria-label={t("navigation")}>
      <ul className={styles.navigationList}>
        {items.map(({ href, labelKey, icon: Icon, destination, isActive }) => (
          <li key={href}>
            <NavigationItem asChild size="icon">
              <ControlTooltip label={t(labelKey)}>
                <Link
                  href={destination}
                  aria-label={t(labelKey)}
                  aria-current={isActive ? "page" : undefined}
                >
                  <Icon size={14} aria-hidden="true" focusable="false" />
                </Link>
              </ControlTooltip>
            </NavigationItem>
          </li>
        ))}
      </ul>
    </nav>
  );
}

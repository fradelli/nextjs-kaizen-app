import { Button } from "@fradelli/ui/button";
import Link from "next/link";
import { useTranslations } from "next-intl";

import type { PlanDomainSwitchProps } from "./plan-domain-switch.types";

const domains = [
  { key: "training", href: "/programs" },
  { key: "nutrition", href: "/programs/nutrition" },
] as const;

/** Switches Plans between training and nutrition plans. */
export function PlanDomainSwitch({ current }: PlanDomainSwitchProps) {
  const t = useTranslations("nutritionPlans");
  return (
    <nav aria-label={t("switchLabel")} className="flex gap-1 rounded-lg bg-muted p-1 self-start">
      {domains.map((domain) => (
        <Button
          key={domain.key}
          asChild
          size="sm"
          variant={domain.key === current ? "default" : "ghost"}
          tone="general"
        >
          <Link href={domain.href} aria-current={domain.key === current ? "page" : undefined}>
            {t(domain.key)}
          </Link>
        </Button>
      ))}
    </nav>
  );
}

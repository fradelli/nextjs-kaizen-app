import { Button } from "@fradelli/ui/button";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { PageState } from "@/components/shared/page-state/page-state";

export function RouteNotFound() {
  const t = useTranslations("routeStates.notFound");
  return (
    <PageState
      layout="page"
      headingLevel={1}
      titleId="route-not-found-title"
      title={t("title")}
      description={t("description")}
      actions={
        <Button asChild>
          <Link href="/workout">{t("action")}</Link>
        </Button>
      }
    />
  );
}

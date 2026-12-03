import { LoadingRegion } from "@fradelli/ui/loading-region";
import { Skeleton } from "@fradelli/ui/skeleton";
import { useTranslations } from "next-intl";

import { routeLoadingStyles } from "./route-loading.styles";

export function RouteLoading() {
  const t = useTranslations("routeStates.loading");
  return (
    <LoadingRegion className={routeLoadingStyles.root} label={t("label")}>
      <div className={routeLoadingStyles.toolbar}>
        <Skeleton className={routeLoadingStyles.control} />
        <Skeleton className={routeLoadingStyles.control} />
      </div>
      <Skeleton className={routeLoadingStyles.grid} />
    </LoadingRegion>
  );
}

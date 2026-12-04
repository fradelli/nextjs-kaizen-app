import { Card, CardDescription, CardHeader, CardTitle } from "@fradelli/ui/card";
import { useTranslations } from "next-intl";

export function TrainingPlanListEmptyState() {
  const t = useTranslations("plans");

  return (
    <Card>
      <CardHeader>
        <CardTitle asChild>
          <h2>{t("emptyTitle")}</h2>
        </CardTitle>
        <CardDescription>{t("emptyDescription")}</CardDescription>
      </CardHeader>
    </Card>
  );
}

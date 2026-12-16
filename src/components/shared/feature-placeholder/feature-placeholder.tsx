import { Badge } from "@fradelli/ui/badge";
import { useTranslations } from "next-intl";

import { PageState } from "@/components/shared/page-state/page-state";
import type { FeaturePlaceholderProps } from "./feature-placeholder.types";

export function FeaturePlaceholder({ description, headingId, title }: FeaturePlaceholderProps) {
  const t = useTranslations("common");
  return (
    <PageState
      layout="page"
      headingLevel={1}
      titleId={headingId}
      title={title}
      description={description}
      eyebrow={<Badge variant="secondary">{t("initialStructure")}</Badge>}
    />
  );
}

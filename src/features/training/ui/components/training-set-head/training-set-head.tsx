import { useTranslations } from "next-intl";

import {
  trainingSetColumns,
  trainingSetUnitKey,
} from "@/features/training/ui/components/training-set-row/training-set-row.utils";
import type { TrainingSetHeadProps } from "./training-set-head.types";

/** The column names of the set table. */
export function TrainingSetHead({ exercise, reference }: TrainingSetHeadProps) {
  const t = useTranslations("training");
  const { dose } = exercise;
  return (
    <div className={`${trainingSetColumns(dose.scope)} text-xs text-muted-foreground`}>
      <span>{t("setHeading")}</span>
      <span>{reference}</span>
      <span>{t("load", { unit: exercise.loadUnit ?? "kg" })}</span>
      <span className={dose.scope === "each_side" ? "col-span-2" : undefined}>
        {t(trainingSetUnitKey(dose.unit))}
      </span>
      <span className="text-center">{t("confirmHeading")}</span>
    </div>
  );
}

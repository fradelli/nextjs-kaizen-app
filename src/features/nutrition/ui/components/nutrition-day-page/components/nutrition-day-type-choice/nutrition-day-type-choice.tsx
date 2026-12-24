"use client";

import { Alert, AlertDescription } from "@fradelli/ui/alert";
import { Button } from "@fradelli/ui/button";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import type { NutritionDayTypeChoiceProps } from "./nutrition-day-type-choice.types";

/** The day type of the date, asked for when it was not chosen; it is never guessed. */
export function NutritionDayTypeChoice({
  civilDate,
  dayTypes,
  chosen,
  revision,
  frozen,
  action,
}: NutritionDayTypeChoiceProps) {
  const t = useTranslations("nutrition");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [problem, setProblem] = useState<"conflict" | "frozen" | "error" | null>(null);

  const choose = (dayTypeDefinitionId: string) => {
    if (dayTypeDefinitionId === chosen) return;
    setProblem(null);
    startTransition(async () => {
      try {
        const result = await action({ civilDate, dayTypeDefinitionId, expectedRevision: revision });
        if (result.status === "saved") router.refresh();
        else if (result.status === "conflict" || result.status === "frozen") {
          setProblem(result.status);
          router.refresh();
        } else setProblem("error");
      } catch {
        setProblem("error");
      }
    });
  };

  return (
    <section aria-labelledby="nutrition-day-type-label" className="flex flex-col gap-2">
      <p id="nutrition-day-type-label" className="fd-text-interface text-muted-foreground">
        {chosen ? t("dayType") : t("dayTypeQuestion")}
      </p>
      <div role="group" aria-labelledby="nutrition-day-type-label" className="flex flex-wrap gap-2">
        {dayTypes.map((dayType) => (
          <Button
            key={dayType.dayTypeDefinitionId}
            type="button"
            size="sm"
            {...(dayType.dayTypeDefinitionId === chosen
              ? { tone: "general" as const, variant: "default" as const }
              : { variant: "outline" as const })}
            aria-pressed={dayType.dayTypeDefinitionId === chosen}
            disabled={pending || (frozen && dayType.dayTypeDefinitionId !== chosen)}
            onClick={() => choose(dayType.dayTypeDefinitionId)}
          >
            {dayType.label}
          </Button>
        ))}
      </div>
      {frozen ? <p className="text-xs text-muted-foreground">{t("dayTypeFrozen")}</p> : null}
      {problem ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>
            {problem === "conflict"
              ? t("dayTypeConflict")
              : problem === "frozen"
                ? t("dayTypeFrozen")
                : t("dayTypeError")}
          </AlertDescription>
        </Alert>
      ) : null}
    </section>
  );
}

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "@fradelli/ui/toast";
import type { AvailablePublicTrainingPlanDto } from "@/features/training/application/training-dto";
import type { CalendarRangeProps } from "../calendar-range.types";

type PlannedTraining = {
  civilDate: string;
  selectedPeriod: { start: string; end: string };
  availablePlan: AvailablePublicTrainingPlanDto;
};

/** Opens the workout editor with a period of the calendar, after loading the plan of its date. */
export function usePlanTraining(loadTrainingDay: CalendarRangeProps["loadTrainingDay"]) {
  const t = useTranslations("schedule");
  const [planned, setPlanned] = useState<PlannedTraining | null>(null);
  async function plan(civilDate: string, start: string, end: string) {
    try {
      const day = await loadTrainingDay(civilDate);
      if (day && "availablePlan" in day && day.availablePlan)
        setPlanned({ civilDate, selectedPeriod: { start, end }, availablePlan: day.availablePlan });
    } catch {
      toast.add({ title: t("errors.unavailable"), type: "error" });
    }
  }
  return { planned, plan, close: () => setPlanned(null) };
}

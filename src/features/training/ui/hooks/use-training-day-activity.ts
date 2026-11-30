import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "@fradelli/ui/toast";
import type { TrainingActivityDto, TrainingDayDto } from "../../application/training-dto";

type LoadTrainingDay = (date: string) => Promise<TrainingDayDto | null>;
type LoadedActivity = {
  activity: TrainingActivityDto;
  availablePlan: Extract<TrainingDayDto, { availablePlan: unknown }>["availablePlan"] | null;
};

/** Full data of a workout, which the calendar loads only when someone opens it. */
export function useTrainingDayActivity(
  loadTrainingDay: LoadTrainingDay,
  civilDate: string,
  activityId: string,
) {
  const t = useTranslations("schedule");
  const [loaded, setLoaded] = useState<LoadedActivity | null>(null);
  const [pending, setPending] = useState(false);
  const request = useRef(0);
  async function load() {
    const id = ++request.current;
    const isLatest = () => request.current === id;
    setPending(true);
    try {
      const day = await loadTrainingDay(civilDate);
      if (!isLatest()) return;
      const activity = day?.activities.find((row) => row.id === activityId);
      if (!day || !activity) throw new Error("Activity unavailable");
      setLoaded({ activity, availablePlan: "availablePlan" in day ? day.availablePlan : null });
    } catch {
      if (isLatest()) toast.add({ title: t("errors.unavailable"), type: "error" });
    } finally {
      if (isLatest()) setPending(false);
    }
  }
  function discard() {
    request.current++;
    setLoaded(null);
  }
  return { loaded, pending, load, discard };
}

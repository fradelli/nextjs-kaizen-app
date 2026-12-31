import { useTranslations } from "next-intl";
import { Diff, Plus } from "lucide-react";
import { Button } from "@fradelli/ui/button";
import { PopoverContent, PopoverRoot, PopoverTrigger } from "@fradelli/ui/popover";
import { ControlTooltip } from "@/components/shared/control-tooltip/control-tooltip";
import { maxCalendarDays } from "../../../../../../../domain/training-calendar-range";

/** Adds and removes days of the calendar, one by one. */
export function CalendarDayCount({
  count,
  onChange,
}: {
  count: number;
  onChange: (count: number) => void;
}) {
  const t = useTranslations("training");
  return (
    <PopoverRoot>
      <PopoverTrigger asChild>
        <ControlTooltip label={t("displayedDays")}>
          <Button size="icon" variant="ghost" tone="neutral" aria-label={t("displayedDays")}>
            <Diff aria-hidden="true" />
          </Button>
        </ControlTooltip>
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-auto items-center gap-1 p-1">
        <Button
          size="icon"
          variant="ghost"
          tone="neutral"
          disabled={count <= 1}
          aria-label={t("fewerDays")}
          onClick={() => onChange(count - 1)}
        >
          &minus;
        </Button>
        <output aria-live="polite" className="min-w-5 text-center tabular-nums">
          {count}
        </output>
        <Button
          size="icon"
          variant="ghost"
          tone="neutral"
          disabled={count >= maxCalendarDays}
          aria-label={t("moreDays")}
          onClick={() => onChange(count + 1)}
        >
          <Plus aria-hidden="true" />
        </Button>
      </PopoverContent>
    </PopoverRoot>
  );
}

import { useTranslations } from "next-intl";
import { ChevronDown } from "lucide-react";
import { Button } from "@fradelli/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@fradelli/ui/dropdown-menu";
import { daysPerWeek } from "../../../../../../../domain/training-calendar-range";

const namedViews = [
  { days: 1, label: "dayView", shortcut: "D" },
  { days: daysPerWeek, label: "weekView", shortcut: "W" },
] as const;
const dayCounts = [2, 3, 4, 5, 6, 7, 8, 9, 10, 14];

export function CalendarViewMenu({
  count,
  onChange,
}: {
  count: number;
  onChange: (count: number) => void;
}) {
  const t = useTranslations("training");
  const named = namedViews.find(({ days }) => days === count);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="secondary" tone="neutral" />}>
        {named ? t(named.label) : t("daysView", { count })} <ChevronDown aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-44" aria-label={t("calendarView")}>
        <DropdownMenuRadioGroup
          value={String(count)}
          onValueChange={(value) => onChange(Number(value))}
        >
          {namedViews.map(({ days, label, shortcut }) => (
            <DropdownMenuRadioItem key={days} value={String(days)}>
              {t(label)}
              <DropdownMenuShortcut>{shortcut}</DropdownMenuShortcut>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>{t("displayedDays")}</DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuRadioGroup
              value={String(count)}
              onValueChange={(value) => onChange(Number(value))}
            >
              {dayCounts.map((days) => (
                <DropdownMenuRadioItem key={days} value={String(days)}>
                  {t("daysView", { count: days })}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

"use client";
import { clockTime, minutesPerDay, snapMinutes } from "../../schedule-minutes";
import { ScheduleSelect } from "../schedule-select/schedule-select";

const options = Array.from({ length: minutesPerDay / snapMinutes }, (_, slot) => {
  const value = clockTime(slot * snapMinutes);
  return { value, label: value };
});

export function ScheduleClock({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  return <ScheduleSelect label={label} items={options} value={value} onChange={onChange} />;
}

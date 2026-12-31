"use client";
import { ScheduleSelect } from "../schedule-select/schedule-select";
import { clockOptions } from "./schedule-clock.constants";

export function ScheduleClock({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  return <ScheduleSelect label={label} items={clockOptions} value={value} onChange={onChange} />;
}

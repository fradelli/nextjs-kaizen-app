import { civilInstant, civilParts } from "../domain/schedule-time";

export function localParts(instant: string) {
  return civilParts(new Date(instant));
}

export function toInstant(date: string, time: string) {
  return civilInstant(date, time).toISOString();
}

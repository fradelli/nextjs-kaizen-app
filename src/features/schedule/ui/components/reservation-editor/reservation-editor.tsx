"use client";
import type { ScheduleReservation } from "../../../application/schedule-range";
import { ReservationForm } from "./components/reservation-form/reservation-form";
import { useFormRestart } from "./hooks/use-form-restart";

/** Moves or resizes one scheduled task, without changing its block or its other reservations. */
export function ReservationEditor({ reservation }: { reservation: ScheduleReservation }) {
  const { key, keepTyped } = useFormRestart(reservation.revision);
  return <ReservationForm key={key} reservation={reservation} keepTyped={keepTyped} />;
}

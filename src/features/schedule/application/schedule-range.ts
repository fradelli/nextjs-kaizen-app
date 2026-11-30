export type ScheduleActivity = {
  id: string;
  revision: number;
  title: string;
  startsAt: string | null;
  endsAt: string | null;
  scheduledDate: string | null;
  parentActivityId: string | null;
  colorKey: string | null;
  tagId: string | null;
  linkedCount: number;
};
export type ScheduleReservation = {
  id: string;
  revision: number;
  todoId: string;
  todoRevision: number;
  title: string;
  completed: boolean;
  startsAt: string;
  endsAt: string;
  parentActivityId: string | null;
  colorKey: string | null;
};
export type ScheduleRange = {
  activities: ScheduleActivity[];
  reservations: ScheduleReservation[];
};

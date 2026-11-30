import { afterEach, expect, it } from "vitest";
import {
  act,
  cleanup,
  render,
  screen,
} from "../../../../../../../../tests/support/render-localized";
import { createSchedulePreview, dayMinute } from "../../schedule-interactions.utils";
import { ScheduleGesturePreview } from "./schedule-gesture-preview";

afterEach(cleanup);
const origin = dayMinute("2026-11-30");

it("marks an invalid interval on each of its days and nothing on other days", () => {
  const store = createSchedulePreview();
  const { container } = render(
    <>
      {["2026-11-30", "2026-12-01", "2026-12-02"].map((date) => (
        <section key={date} data-date={date}>
          <ScheduleGesturePreview store={store} date={date} />
        </section>
      ))}
    </>,
  );
  act(() =>
    store.set({
      kind: "create",
      start: origin + 1260,
      end: origin + 1440 + 720,
      error: "invalid",
    }),
  );
  const segment = (date: string) =>
    container.querySelector<HTMLElement>(`[data-date="${date}"] [data-schedule-invalid]`);
  expect(segment("2026-11-30")).toHaveStyle({ top: "87.5%", height: "12.5%" });
  expect(segment("2026-12-01")).toHaveStyle({ top: "0%", height: "50%" });
  expect(segment("2026-12-02")).toBeNull();
  act(() => store.set({ kind: "create", start: origin + 1260, end: origin + 1440 + 720 }));
  expect(segment("2026-11-30")).toBeNull();
});

it("announces the interval, the error, or the group", () => {
  const store = createSchedulePreview();
  render(<ScheduleGesturePreview store={store} />);
  const status = screen.getByRole("status");
  expect(status).toBeEmptyDOMElement();
  act(() => store.set({ kind: "create", start: origin + 540, end: origin + 600 }));
  expect(status).toHaveTextContent("2026-11-30 09:00 → 2026-11-30 10:00");
  act(() =>
    store.set({
      kind: "move",
      start: origin + 540,
      end: origin + 600,
      parent: {
        id: "work",
        title: "Work",
        revision: 0,
        startsAt: "2026-11-30T12:00:00.000Z",
        endsAt: "2026-11-30T15:00:00.000Z",
        scheduledDate: null,
        parentActivityId: null,
        tagId: null,
        colorKey: null,
        linkedCount: 0,
      },
    }),
  );
  expect(status).toHaveTextContent("Dentro de Work, 2026-11-30 09:00 → 2026-11-30 10:00");
  act(() => store.set({ kind: "create", start: origin, end: origin, error: "invalid" }));
  expect(status).not.toHaveTextContent("→");
  expect(status).not.toBeEmptyDOMElement();
  act(() => store.set({ kind: "group", listId: "other", start: 0, end: 15 }));
  expect(status).toHaveTextContent("Mover para este grupo.");
});

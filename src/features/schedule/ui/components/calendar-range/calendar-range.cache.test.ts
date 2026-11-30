import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { activityFixture } from "../../../../../../tests/support/schedule-fixtures";
import { CalendarDayCache } from "./calendar-range.cache";
import type { CalendarDay } from "./calendar-range.types";

const day = (civilDate: string) =>
  ({ civilDate, state: "ready", activities: [] }) as unknown as CalendarDay;
const monday = "2026-11-30";
const tuesday = "2026-12-01";
const request = vi.fn<typeof fetch>();
const signalOf = (call: number) => request.mock.calls[call][1]!.signal!;
const loaded = (cache: CalendarDayCache) => [...cache.snapshot().days.keys()];

beforeEach(() => {
  request.mockImplementation(async (url) => Response.json(day(String(url).slice(-10))));
  vi.stubGlobal("fetch", request);
});
afterEach(() => {
  vi.unstubAllGlobals();
  request.mockReset();
});

describe("days of the open calendar", () => {
  it("reads only the missing days, at most four at a time, until all are there", async () => {
    const cache = new CalendarDayCache([day(monday)]);
    const dates = [monday, ...Array.from({ length: 6 }, (_, index) => `2026-12-0${index + 1}`)];
    cache.show(dates);
    expect(request).toHaveBeenCalledTimes(4);
    await vi.waitFor(() => expect(loaded(cache)).toEqual(dates));
    expect(request).toHaveBeenCalledTimes(6);
  });

  it("keeps a failed day until a retry", async () => {
    request.mockRejectedValueOnce(new Error("offline"));
    const cache = new CalendarDayCache([]);
    cache.show([monday]);
    await vi.waitFor(() => expect(cache.snapshot().failed).toEqual(new Set([monday])));
    cache.show([monday]);
    expect(request).toHaveBeenCalledOnce();
    cache.retry();
    await vi.waitFor(() => expect(loaded(cache)).toEqual([monday]));
  });

  it.each([
    ["an error", () => new Response(null, { status: 500 })],
    ["another date", () => Response.json(day(tuesday))],
  ])("treats %s as a failure", async (_, response) => {
    request.mockResolvedValueOnce(response());
    const cache = new CalendarDayCache([]);
    cache.show([monday]);
    await vi.waitFor(() => expect(cache.snapshot().failed.has(monday)).toBe(true));
  });

  it("drops a read that started before a change, and reads the day again", async () => {
    const answer = Promise.withResolvers<Response>();
    request.mockReturnValueOnce(answer.promise);
    const cache = new CalendarDayCache([]);
    cache.show([monday]);
    cache.applyPatch({
      dates: [monday],
      refreshedDates: [],
      range: { activities: [], reservations: [] },
    });
    expect(signalOf(0).aborted).toBe(true);
    expect(request).toHaveBeenCalledTimes(2);
    answer.resolve(Response.json({ ...day(monday), state: "stale" }));
    await vi.waitFor(() => expect(loaded(cache)).toEqual([monday]));
    expect(cache.snapshot().days.get(monday)?.state).toBe("ready");
  });

  it("replaces the refreshed days and forgets the other changed ones", () => {
    const cache = new CalendarDayCache([day(monday), day(tuesday)]);
    const activity = activityFixture();
    const listener = vi.fn();
    const unsubscribe = cache.subscribe(listener);
    cache.applyPatch({
      dates: [monday, tuesday],
      refreshedDates: [monday],
      range: { activities: [activity], reservations: [] },
    });
    expect(listener).toHaveBeenCalledOnce();
    expect(loaded(cache)).toEqual([monday]);
    expect(cache.snapshot().days.get(monday)?.schedule?.activities).toEqual([activity]);
    unsubscribe();
    cache.invalidate([monday]);
    expect(listener).toHaveBeenCalledOnce();
    expect(loaded(cache)).toEqual([]);
  });

  it("takes a new render of the server once", () => {
    const source = [day(monday)];
    const cache = new CalendarDayCache(source);
    const before = cache.snapshot();
    cache.refresh(source);
    expect(cache.snapshot()).toBe(before);
    cache.refresh([day(tuesday)]);
    expect(loaded(cache)).toEqual([monday, tuesday]);
  });

  it("forgets the days off screen beyond its limit, and cancels its reads on request", () => {
    request.mockReturnValue(new Promise(() => {}));
    const dates = Array.from({ length: 90 }, (_, index) =>
      new Date(Date.UTC(2026, 0, 1 + index)).toISOString().slice(0, 10),
    );
    const cache = new CalendarDayCache([]);
    cache.show(dates.slice(0, 2));
    cache.refresh(dates.map(day));
    expect(cache.snapshot().days.size).toBe(84);
    expect(loaded(cache).slice(0, 2)).toEqual(dates.slice(0, 2));
    cache.show([monday]);
    cache.cancelReads();
    expect(signalOf(request.mock.calls.length - 1).aborted).toBe(true);
  });
});

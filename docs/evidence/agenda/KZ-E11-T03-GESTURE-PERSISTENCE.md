# Schedule gestures with persistence

- **Type:** Evidence.
- **Area:** Schedule.
- **Related tasks:** [KZ-E11-T03](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E11-schedule-evolution/T03-persist-calendar-interactions.md), [KZ-E11-T05](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E11-schedule-evolution/T05-link-common-activities.md), [KZ-E11-T02](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E11-schedule-evolution/T02-prototype-calendar-interactions.md).

Records how the gestures of the [drag-and-drop plan](../../plans/agenda/AGENDA-DRAG-AND-DROP.md) were connected to the schedule commands and what was checked.

## Approval and POC limitations

The owner evaluated the POC (`codex/E11-T01-agenda-dnd`, `863bdaa`) and authorized the implementation on 2026-11-29.

| POC limitation | Resolution |
| --- | --- |
| On mobile, the modal task panel covers the grid, so a task cannot be dragged across it. | Editing a task name offers "Schedule or move", a form with the same commands as the gesture. |
| A gesture cannot navigate to hidden dates. | Unchanged. The form accepts any date. |
| Touch on the free grid competes with scrolling. | Touch keeps the tap selection; only mouse and pen select by dragging. |

## Behavior

| Gesture | Command | Dialog |
| --- | --- | --- |
| Select a period, across days | `create_activity` | Activity editor |
| Drop an activity with no items on the body of a block, on its side strip, or in a free time | `place_activity`, with or without the block | None |
| Move an activity with linked items | `move_activity` | Keep or shift (`ScheduleConfirm`) |
| Drag the upper or lower edge | `resize_activity`; linked items keep their times, and cutting one is refused | None |
| Drop a task on a block or a free time | `reserve` or `reserve_new` | None |
| Drop a task on a group | `change_list` | None |

- Pointer movement changes only a preview store. The command is sent on drop, or after the linked-items decision, with the revision read when the gesture started.
- The preview uses the layout of the grid with the change already applied: beside an overlapping activity, or inside the block of a task. An invalid destination is marked in red.
- The preview stays on the destination until the server answers. A failure shows a toast and leaves the saved data unchanged on screen.
- Writes run one at a time in the client, so a late response does not restore older data in the cache. A retry after a lost response reuses the operation ID.
- Gestures work while an activity editor is open; the form restarts from the saved values when its activity changes.

## Results

Run on 2026-11-29 in the task branch, on top of `developer` at `63fb62b`.

| Check | Result |
| --- | --- |
| `pnpm test:coverage` | 638 tests passed; all thresholds met without changing them |
| `pnpm test:integration`, PostgreSQL 17 | 77 tests passed, including replay, stale revision, and a resize that would cut a reservation |
| `pnpm test:browser`, Chromium | 13 tests passed: move, fast drag, preview against the saved place, resize of both edges, cancel, Escape, task drop, shared completion, group change, reload, selection across days, keep and shift, entering and leaving a block by pointer and keyboard, resize with the editor open, mobile tap, and mobile form |
| Format, lint, structure, i18n, types, CI scripts, data, docs, build, and audit gates | Passed |

Seven defects found in the review were fixed, each with a test:

- While a task name was edited, the drag library exposed the whole row as a disabled button.
- A tap on a free time no longer opened the editor on mobile.
- A new selection did nothing while an editor was open.
- The autoscroll loop ran on every frame without a gesture.
- The resize edge was disabled while an editor was open, and its color matched the card.
- A fast drag dropped before the release point, because the drag library reports moves late.
- The held point was read from the first move instead of the press, so a fast drag lost that distance.

## Limits

- Safari on iOS and Chrome on Android were not tested on physical devices. The mobile evidence is Chromium emulation.
- Screen readers were not tested. Keyboard start, movement, and cancellation ran in Chromium.
- The browser suite does not run in CI. It needs a disposable PostgreSQL on `127.0.0.1:55440`, database `kaizen_local`, with the migrations applied and `SCHEDULE_BROWSER_DATABASE_URL` set; run it with `pnpm test:browser`.
- Individual reservations stay in their own task.
- Links have one level: an activity with items cannot enter a block, and a task cannot enter a linked activity.
- By keyboard, Space picks up, arrows move, Shift with the vertical arrows moves the end, Alt and Shift the start, Shift with the horizontal arrows enters the block on that side or leaves it, and Enter opens the editor. Shift works on a focused card without picking it up, and releasing it saves. Each card is one tab stop.

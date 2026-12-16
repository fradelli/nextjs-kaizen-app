# Kaizen offline map

- **Type:** Plan.
- **Area:** Progressive web app.
- **Related tasks:** [KZ-E14-T01](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E14-progressive-web-app/T01-map-offline-areas.md), [KZ-E14-T02](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E14-progressive-web-app/T02-plan-offline-work.md), [KZ-E14-T03](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E14-progressive-web-app/T03-add-service-worker.md).

States what each Kaizen area does without a connection. KZ-E14-T02 turns it into roadmap tasks and KZ-E14-T03 uses it to choose what the service worker keeps.

**Approval:** the owner approved the classes, the sync notices, and the four decisions below on 2026-11-30.

Base: `developer` at `95639a6`, read on 2026-11-30. The code was read, not run offline.

## Classes

| Class | Without a connection |
| --- | --- |
| `online-only` | The area shows an offline notice. A write is disabled and keeps what was typed. |
| `read offline` | The area shows the last data seen, with its date and time and a "may be outdated" mark. It does not write. |
| `write offline` | Same as `read offline`, and the write goes to a queue on the device, shows as "waiting to sync", and is sent when the connection returns. |

A queued write is never shown as saved, which keeps the rule in [P0](../../product/P0.md#regras-comuns-de-registro).

## Sync notices

The owner asked on 2026-11-30 for a notice that the data is sent when the connection returns, and approved the design below. The texts come from the message catalogs.

| Moment | What the user sees |
| --- | --- |
| The connection drops | A fixed notice: no internet; what you record stays on this device and is sent when the internet returns. |
| A write enters the queue | The same message next to the record, and a "waiting to sync" mark on it. |
| While writes wait | The number of writes waiting, visible on every page. |
| The connection returns | "Syncing", then "all data synced". The marks go away only after the server confirms each write. |
| The server rejects a write | The record stays on the device with the reason, and the user chooses: try again, or discard. |
| The device cannot store the write | An error. The write is not shown as waiting, and what was typed stays on screen. |

The queue is sent only while the app is open (see [Shared redesign](#shared-redesign)), so the notice says "open the app with internet to send" and does not promise sending with the app closed.

## Where the data stays

| Data | Today | Planned |
| --- | --- | --- |
| Running workout | `localStorage` | Stays there until KZ-E14-T02 plans the move to IndexedDB. |
| Feedback typed when finishing | `sessionStorage`, lost when the app closes | Stored with the workout draft. |
| Writes waiting to sync | Memory, lost when the app closes | IndexedDB. Removed only after the server confirms, or when the user discards. |
| Last calendar range and workouts of today and tomorrow | Memory, lost when the app closes | IndexedDB. |
| App shell (page structure, scripts, and icons) | Not kept for offline use | Cache Storage, written by the service worker of KZ-E14-T03. |

Limits of this storage:

- It belongs to one browser profile or installed app on one device. Another device does not see a write before it syncs.
- Clearing the site data or removing the app deletes the writes that did not sync. The browser may also delete them when space runs out; the app asks for persistent storage (`navigator.storage.persist()`), which the browser may refuse.
- It is not encrypted by the app.

## What the code already does

- A running workout is written to `localStorage` on every change (`use-training-activity-draft.ts`). Sets, load, timer, and pauses need no network; only finishing does.
- The feedback typed when finishing is in `sessionStorage` (`use-training-activity-completion-draft.ts`), which is lost when the installed app closes.
- Finishing the same workout twice is safe: the server compares the request with the saved execution and returns the saved result (`completeTrainingActivityFromDraft`).
- Schedule commands carry an `operationId`, and `AgendaMutationReceipt` returns the first result on a replay. The client queue and its operation IDs live in memory (`use-schedule-mutations.ts`).
- Days seen in the calendar are kept in memory (`CalendarDayCache`). Moving between dates reads `GET /workout/calendar-day` and does not reload the page.
- No page opens offline: there is no service worker.

## Built routes

Keys and conflict rules of a `write offline` route are the ones of its actions, in [Built actions](#built-actions).

| Route | Reads | Writes | Class | Redesign needed |
| --- | --- | --- | --- | --- |
| `src/app/page.tsx` (`/`) | — | — | `read offline` | It only redirects, and the manifest starts here. Offline, the service worker answers with the `/workout` shell. |
| `src/app/workout/page.tsx` (`/workout`) | Calendar days, activities, reservations, lists, first tasks, tags | Workout and schedule actions | `write offline` | Keep the last snapshot on the device and draw the page from it. |
| `src/app/workout/activity/[occurrenceKey]/page.tsx` | The day and the workout with its prescription | Workout actions | `write offline` | Keep the workouts of today and tomorrow on the device before they are opened. |
| `src/app/@workout/(.)workout/activity/[occurrenceKey]/page.tsx` | Same as the workout page | Workout actions | `write offline` | Same as the workout page; the overlay opens from the device data. |
| `src/app/@workout/page.tsx`, `src/app/@workout/default.tsx`, `src/app/@workout/[...catchAll]/page.tsx` | — | — | `read offline` | None; they render nothing. |
| `src/app/nutrition/page.tsx` (`/nutrition`) | Messages | — | `read offline` | Shell only; it is a placeholder until KZ-E07-T02. |
| `src/app/foundations/page.tsx` (`/foundations`) | — | — | `online-only` | None; it is a showcase. |
| `src/app/workout/calendar-day/route.ts` | One calendar day | — | `read offline` | The response is `no-store`; the app stores the day itself instead of the HTTP cache. |

## Built actions

### Workout: `src/app/workout/training-actions.ts`

| Action | Writes | Class | Idempotency key | Conflict rule | Redesign needed |
| --- | --- | --- | --- | --- | --- |
| `controlTrainingActivityAction`, `complete` | Activity, intervals, exercises, sets | `write offline` | `activityId`, `expectedRevision`, and `completionRequestedAt`; the server already compares a replay | The server wins. The draft stays on the device, and the user discards it or opens the saved workout. | Persist the feedback with the draft; accept a late sync (decision 1). |
| `controlTrainingActivityAction`, `record_completed` | Activity status and feedback | `write offline` | New `operationId` with a receipt; today a replay returns a conflict | The server wins. If the activity is already completed, drop the queued record and show the saved one. | Receipt for workout writes; accept a late sync (decision 1). |
| `controlTrainingActivityAction`, `update_feedback` | Intensity, energy, comment | `online-only` | — | — | Keep the typed text. |
| `saveTrainingActivityExerciseAction` | One exercise of a completed workout | `online-only` | — | — | It corrects a finished workout and can wait. Keep the typed values. |
| `addTrainingActivityAction` | New activity and its preparation | `online-only` | — | — | A replay creates a duplicate, and the ID comes from the server. |
| `updateTrainingActivityAction` | Activity plan, time, or date | `online-only` | — | — | Planning; it can wait. |
| `deleteTrainingActivityAction` | Removes an activity and its preparation | `online-only` | — | — | Planning; it can wait. |

### Schedule: `src/app/workout/schedule-actions.ts`

| Action | Reads or writes | Class | Idempotency key | Conflict rule | Redesign needed |
| --- | --- | --- | --- | --- | --- |
| `loadTodoLists` | Reads lists | `read offline` | — | — | Keep the pages seen. |
| `loadTodos` | Reads tasks of one list | `read offline` | — | — | Keep the pages seen. |
| `loadCalendarTrainingDay` | Reads the plan available on a date, to plan a workout | `online-only` | — | — | It only serves planning. |
| `mutateScheduleAction`, `create_todo` | Writes a task | `write offline` | `operationId`, already supported | The new task is always kept. If its list was deleted meanwhile, it goes to Inbox. | Persist the queue; add the Inbox fallback to the command. |
| `mutateScheduleAction`, `complete` | Writes the task checkbox | `write offline` | `operationId`, already supported | The last tap wins for the checkbox: on a revision conflict, read the current revision and send once more with a new `operationId`. If the task is gone, drop the write and tell the user. | Persist the queue; keep only the last tap per task. A task created offline can be completed only after it syncs, because its ID comes from the server. |
| `mutateScheduleAction`, `update_todo`, `change_list` | Writes a task | `online-only` | — | — | Keep the typed name. |
| `mutateScheduleAction`, `create_list`, `update_list`, `delete_list` | Writes a group | `online-only` | — | — | Organization; it can wait. |
| `mutateScheduleAction`, `create_tag`, `update_tag` | Writes a tag | `online-only` | — | — | Organization; it can wait. |
| `mutateScheduleAction`, `create_activity`, `update_activity`, `delete_activity` | Writes an activity | `online-only` | — | — | Keep the editor open with its values. |
| `mutateScheduleAction`, `move_activity`, `place_activity`, `resize_activity` | Writes the time and the link of an activity | `online-only` | — | — | Gestures are disabled offline. Their result depends on free time and on the revisions of the activity and its block. |
| `mutateScheduleAction`, `reserve`, `reserve_new`, `remove_reservation` | Writes a reservation | `online-only` | — | — | Same reason as the gestures. |
| `mutateScheduleAction`, `place_reservation` | Moves or resizes one reservation | `online-only` | — | — | Same reason as the gestures. KZ-E11-T04 already disables its gesture offline, and its editor keeps the typed values. |

## Planned areas

These open tasks add a screen or a write. They are designed offline from the start, by owner decision of 2026-11-28. Their keys and rules are proposals, because their contracts do not exist yet.

| Task | Adds | Class | Idempotency key | Conflict rule | What the design must include |
| --- | --- | --- | --- | --- | --- |
| KZ-E07-T02, diet page for the day | Screen; choice of the day type | `write offline` | `operationId`; one assignment per workspace and date | The server wins when another day type is saved. Show both and ask. | Plan of the day on the device; the day type chosen offline. |
| KZ-E07-T03, record meals | Meal status, option, comment | `write offline` | `operationId`; one execution per assignment and meal | The last record of the same meal wins when the plan version is the same. With another plan version, ask. | Receipt for meal writes; save by meal, not by page. |
| KZ-E07-T04, safety and provenance | Notices on the diet page | `read offline` | — | — | Notices travel with the plan stored on the device. |
| KZ-E09-T02, sleep | Screen and record | `write offline` | `operationId`; KZ-E09-T01 sets the natural key | The last record of the same night wins. | KZ-E09-T01 confirms the key, and whether sensitive data may stay on the device. |
| KZ-E09-T03, general activities | Screen and record | `write offline` | `operationId`, with an ID created on the device | The server wins on an edited record. Overlap is a warning, not a conflict. | KZ-E09-T01 confirms the rules. |
| KZ-E09-T06, languages | New routes and catalogs | `read offline` | — | — | The shell keeps the catalog of the chosen language; the old URLs also open offline. |

Open tasks with no screen or write of their own: KZ-E07-T01 and T05; KZ-E09-T01, T04, T05, T07, T08, and T10; KZ-E11-T06 to T08. KZ-E09-T10 and KZ-E11-T06 to T08 only define later work, so the tasks they create need a row here.

## Shared redesign

| Fact | Design |
| --- | --- |
| A Server Action ID can change with a new build, so a write queued before a deploy may not reach it. | One versioned Route Handler receives queued writes and calls the same use cases. It is an exception to the Route Handlers rule of [TARGET-ARCHITECTURE](../../architecture/TARGET-ARCHITECTURE.md#route-handlers), accepted in decision 2; the task that builds it updates that rule. |
| Safari has no Background Sync. | Send the queue when the app opens, when it returns to the screen, and on the `online` event. |
| The training draft is in `localStorage` and the schedule queue is in memory. | Keep one ordered queue in IndexedDB and send one request at a time. |
| A second queued write on the same record would carry an old revision. | Only the `write offline` rows enter the queue, with at most one pending write per record. |
| Access has no login, and anyone who uses the device profile can read its data. | Store only what the rows need, outside any shared HTTP cache, and offer one "clear device data" action. |

## Owner decisions

Approved on 2026-11-30.

1. **Late sync of a workout.** The server accepts an execution only for today or yesterday, although a draft may start up to 7 days before. A workout finished offline on Friday and synced on Sunday is rejected. For queued writes, the server checks the window against `completionRequestedAt`, with the 7-day limit.
   - Since KZ-E06-T27 (2026-12-04), the server accepts an execution on any date up to today, so a late sync is no longer rejected by its date. The 7-day limit on a draft start remains.
2. **Route Handler for the queue.** The exception to the architecture rule is accepted, for the queue only.
3. **First release.** Workout completion, retrospective record, new task, and task checkbox are the only built writes that work offline.
4. **How much is kept.** The last calendar range seen, plus the full workouts of today and tomorrow.

## Unknowns

- Whether the workout draft survives in an installed iPhone app after days without use.
- How many calendar days fit on the device without slowing the app.

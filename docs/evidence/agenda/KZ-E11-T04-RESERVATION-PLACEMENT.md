# Moving and resizing one reservation

- **Type:** Evidence.
- **Area:** Schedule.
- **Related tasks:** [KZ-E11-T04](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E11-schedule-evolution/T04-edit-individual-reservations.md), [KZ-E11-T03](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E11-schedule-evolution/T03-persist-calendar-interactions.md), [KZ-E14-T11](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E14-progressive-web-app/T11-disable-online-only-writes.md).

Records the command that changes one reservation of a task, how the gesture and the editor use it, and what was checked. It follows the [gesture evidence of KZ-E11-T03](KZ-E11-T03-GESTURE-PERSISTENCE.md) and the [approved schedule rules](../../product/telas/agenda-regras-de-produto.md#reserva-de-to-do-fora-do-horário-do-pai): dragging a card changes only the chosen reservation, and the checkbox stays the one of the task.

## Command

`place_reservation` carries the reservation ID and revision, the new start and end, and the block that receives the task with the revision the page saw, or `null` for no block.

| Check | Result when it fails |
| --- | --- |
| The reservation exists and has the expected revision | `conflict`, `revision_changed` |
| Start and end fall on 00, 15, 30, or 45 minutes, and the end is after the start | `invalid`, `invalid_interval` |
| The block exists, has the expected revision, and is not inside another block | `conflict`, or `invalid`, `nested_move_requires_review` |
| The interval fits in the block | `invalid`, `outside_parent` |
| No other task or activity of the block shares that time | `invalid`, `occupied` |

- The reservation keeps its ID, task, and placement. Its block, the other reservations of the task, and the task itself, with its checkbox, are not written.
- The block the task leaves and the block it enters get a new revision, as with the other link changes, so that a page with an older copy of them gets a conflict instead of overwriting.
- The command runs in the serializable transaction of the other schedule commands, with the same receipt by `operationId` and the same reservation history.

## Behavior

| Action | Intent and command |
| --- | --- |
| Drag a task card onto the body of a block | The task enters the block, with its duration, at the chosen time |
| Drag it onto the side strip of a block or onto a free time | The task stays on its own, with its duration |
| Drag its upper or lower edge | The task keeps its block while it still fits there, and becomes independent beyond it, as linked activities do |
| Open the card and change the dates, times, or block | The editor builds the same intent and sends the same command |

- Dropping a task at its own time, outside a block or in its own block, writes nothing. Escape and a canceled drag write nothing.
- A task keeps its color while it stays in the same block, takes the color of a new block, and takes the color of its list when it leaves every block, as when its block is deleted with "Manter na agenda".
- The card is not picked up by keyboard. Enter or Space opens the editor, which is the keyboard and touch alternative.
- The editor starts with the block where the task is drawn. It does not change the block by itself: a time outside the chosen block shows the error, and the user chooses another block or "Sem bloco".

## Offline

The action is `online-only`, as in the [offline map](../../plans/pwa/OFFLINE-MAP.md). While the browser reports no connection, the card cannot be dragged or resized, and the editor shows "Sem internet…", keeps what was typed, and disables "Salvar" until the connection returns.

The other gestures and actions are not disabled offline yet; [KZ-E14-T11](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E14-progressive-web-app/T11-disable-online-only-writes.md) does that for every `online-only` action.

## Decisions for the owner to confirm

The approved rules do not say what happens when one reservation leaves its block. This task chose:

1. A task dropped on a free time or on the side strip becomes independent, with the color of its list. The alternative is to keep the link outside the block, as when the block moves with "Manter horários".
2. A resized task beyond its block becomes independent, as a linked activity does.

## Results

Run on 2026-12-15 in the task branch, on top of `developer` at `6e72ca3`. The counts are in the task `Result`.

| Check | Result |
| --- | --- |
| Unit and component tests | Passed, including the intent, the command, the preview, the gesture, and the editor online and offline |
| `pnpm test:integration`, PostgreSQL 18 | Passed, including identity, untouched block, siblings, and task, retry with the same `operationId`, occupied time, a nested block, stale revisions of the task and the block, two concurrent edits for the same time, and rollback of a failed transaction |
| `pnpm test:browser`, Chromium | 14 tests passed; the new one moves a task inside its block, resizes it, moves it to another day on its own, and checks that it waits offline and saves when the connection returns |

## Limits

- Safari on iOS and Chrome on Android were not tested on physical devices.
- Screen readers were not tested.

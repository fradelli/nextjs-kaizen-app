# Nutrition · the diet of the day

- **Type:** Product.
- **Area:** Nutrition execution.
- **Related tasks:** [KZ-E07-T01](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E07-nutrition-execution/T01-project-active-nutrition-plan.md), [KZ-E07-T02](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E07-nutrition-execution/T02-create-nutrition-page.md), [KZ-E07-T03](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E07-nutrition-execution/T03-record-meal-execution.md).

**Status:** approved by the owner on 2026-12-22. The owner approved a clickable prototype for flow and content; its calorie, macronutrient, and food table parts are dropped. The look follows the training exercise card and the shared components. Where a task and the [nutrition product rules](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E07-nutrition-execution/README.md#product-rules) differ, the product rules apply.

## Page

- Route: `/nutrition`, with `?date=YYYY-MM-DD`. A missing or invalid date opens today in America/Sao_Paulo.
- The page does not repeat its own name as a visible title (owner rule, 2026-12-22). The visible `h1` is the active plan's name, which wraps on a phone, with "Trocar programa" beside it, linking to `/programs/nutrition`.
- Below it: the date and the calendar's date controls, shared with `/workout` (`DateStepLink` and `DateTodayControl` in `src/components/shared/`): ghost arrows for the previous and next day and "Hoje" in the middle, with a tooltip and the "T" shortcut. On today, "Hoje" shows as current and is disabled.
- While the page loads, the shared route loading shows, as on Treinos.
- No active plan: a visually hidden `h1` "Alimentação" and the same empty state as Treinos, with "Escolher em Programas".
- The plan changes only in Plans. A day with recorded meals keeps the plan version they were recorded with.

## Day type

- The day type is asked for when it was not chosen ("Que tipo de dia é hoje?"); it is never guessed. No meals show until it is chosen.
- The choice is saved with the day's revision. A change made elsewhere is a conflict; the page refreshes and says so.
- Once a meal of the day is recorded, the day type no longer changes, and the page says why.

## Meal card

- Each meal is a section with one card per option, in the plan's meal order, in the style of the exercise card. The card header shows the meal; below it, the time (only when the plan has one) and the status; and on the next line the option's label and "Opção 1 de 3", with "padrão" on the first.
- Each food has a row in the set-table columns of the exercise card: the name with its unit below it in secondary text (no line when there is no unit), a quantity input filled from the plan, and an "ate it" checkbox that starts checked. Every quantity input has the same width and sits in one column, on phone and desktop. The input is named with the food and the unit. Quantities are text and may be a range, a household measure, or blank; they show as stored and are never converted.
- A meal with several options shows its cards side by side, with part of the next card visible, and no arrow buttons. They move by touch, mouse drag, wheel, and the left and right arrow keys on the focused carousel. A mouse drag never starts on a field or a control, so text in fields can be selected. Only a gesture chooses the option; a layout change never does. It opens on the first option, the default. Moving between options keeps what was changed and records nothing. The next day opens on the default again. With reduced motion, the cards move without animation. A meal with one option is a single card.
- The design system has no carousel; this one uses native scroll snapping inside the nutrition feature (`nutrition-option-carousel`).
- "Adicionar alimento" adds a food for that day only: typed text, a quantity, and a unit of g, ml, or L. It is marked "a mais" and can be removed. The plan never changes.
- Nothing about calories, macronutrients, or a food table shows, not even "no information".

## Recording (KZ-E07-T03)

- Each option card has its own "Concluir" switch. It records the meal with that option and an optional comment; only then is anything saved. Until then the card says "A concluir", and a day nobody opened never looks followed.
- Only one option per meal can be concluded. The other options stay visible but locked, with a note to reopen the concluded one first; reopening frees them. The server refuses, as a conflict, a conclusion of a meal that is already concluded, even with its current revision; a repeated operation key still returns its first result.
- A concluded card shows what was recorded and can be reopened and corrected. Reopening keeps the record as "pending" until it is concluded again.
- Recorded status, from what was concluded:

| What was concluded | Status |
| --- | --- |
| Every plan food checked, quantities as the plan wrote them, no extra food | `followed_plan` |
| No food checked and no extra food | `skipped` |
| Anything else: a food unchecked, a changed quantity, or an extra food | `followed_different`, with a description written by the server from the recorded foods |

- The server checks the workspace, the plan version of the day, the revision, and a repeat-safe key, as in the plan save. A failed save keeps what was typed.

## Accessibility

- Every input and checkbox is named after its food; the arrows are named after the meal; the option count is announced politely. Options off screen are inert.
- Fixed elements keep clear of the mobile bottom navigation.

# Nutrition · the diet of the day

- **Type:** Product.
- **Area:** Nutrition execution.
- **Related tasks:** [KZ-E07-T01](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E07-nutrition-execution/T01-project-active-nutrition-plan.md), [KZ-E07-T02](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E07-nutrition-execution/T02-create-nutrition-page.md), [KZ-E07-T03](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E07-nutrition-execution/T03-record-meal-execution.md).

**Status:** approved by the owner on 2026-12-22. The owner approved a clickable prototype for flow and content; its calorie, macronutrient, and food table parts are dropped. The look follows the training exercise card and the shared components. Where a task and the [nutrition product rules](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E07-nutrition-execution/README.md#product-rules) differ, the product rules apply.

## Page

- Route: `/nutrition`, with `?date=YYYY-MM-DD`. A missing or invalid date opens today in America/Sao_Paulo.
- The page does not repeat its own name as a visible title (owner rule, 2026-12-22). The visible `h1` is the active plan's name, which wraps on a phone, with "Trocar plano" beside it, linking to `/plans/nutrition`.
- Below it: the date, previous day, "Hoje", and next day. "Hoje" is disabled on today.
- No active plan: a visually hidden `h1` "Alimentação" and an empty state with "Escolher em Planos".
- The plan changes only in Plans. A day with recorded meals keeps the plan version they were recorded with.

## Day type

- The day type is asked for when it was not chosen ("Que tipo de dia é hoje?"); it is never guessed. No meals show until it is chosen.
- The choice is saved with the day's revision. A change made elsewhere is a conflict; the page refreshes and says so.
- Once a meal of the day is recorded, the day type no longer changes, and the page says why.

## Meal card

- One card per meal of the day type, in the plan's meal order, in the style of the exercise card. The time shows only when the plan has one.
- Each food has a row: name, a quantity input filled from the plan, the unit, and an "ate it" checkbox that starts checked. Quantities are text and may be a range, a household measure, or blank; they show as stored and are never converted.
- Several options show as a carousel, moved by swipe and by arrows, labelled "Opção 1 de 3". It opens on the first option, the default, marked "padrão". Moving between options keeps what was changed and records nothing. The next day opens on the default again.
- "Adicionar alimento" adds a food for that day only: typed text, a quantity, and a unit of g, ml, or L. It is marked "a mais" and can be removed. The plan never changes.
- Nothing about calories, macronutrients, or a food table shows, not even "no information".

## Recording (KZ-E07-T03)

- The "Concluir refeição" switch on the card records the meal with the option on screen; only then is anything saved. Until then the card says "A concluir", and a day nobody opened never looks followed.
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

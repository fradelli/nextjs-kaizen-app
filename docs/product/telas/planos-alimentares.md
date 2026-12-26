# Nutrition plans · editor

- **Type:** Product.
- **Area:** Plan authoring.
- **Related tasks:** [KZ-E07-T06](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E07-nutrition-execution/T06-create-and-edit-nutrition-plans.md).

**Status:** approved by the owner on 2026-12-22 and built in KZ-E07-T06. The owner approved a clickable prototype and the decisions below; the [static mockup](planos-alimentares-mockup.html) is the earlier proposal and is kept for history. Where this page and the mockup differ, this page and the [nutrition product rules](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E07-nutrition-execution/README.md#product-rules) apply.

## Approved decisions (2026-12-22)

1. Nutrition plans live under Programas, beside training, with a "Treino · Alimentação" switch (`/programs` and `/programs/nutrition`). The list shows no visible page title; "Novo programa" sits beside the search, below the switch (changed on 2026-12-24 to match training).
2. A plan can be saved with a name only. Activation needs at least one day type with a meal that has an option; the server refuses it otherwise and the screen says why.
3. An existing imported plan can be edited: the save creates a new version and keeps the original. What the editor does not show (item alternatives and other item fields, carbohydrate modules and limits, energy band status, timing rules, follow-up rules, unknowns, option references, and plan policy) is carried over on the server.
4. An import never replaces a plan already active. Plans are no longer imported (KZ-E12-T26 removes the import).
5. Out of this task: editing carbohydrate modules, times per day type, duplicating, archiving, and deleting plans; the food table, calories, and macronutrients; the diet page of the day.
6. The active plan can be edited. The saved version applies at once and recorded meals do not change; the editor says so before saving.
7. Meals come only from the fixed list Café da manhã, Lanche da manhã, Almoço, Lanche da tarde, Jantar, and Ceia, marked in "Quais refeições você faz?". The server refuses any other new meal. A stored meal with another name keeps it and stays editable and removable. There is no free meal name.
8. A meal can have several options. The first is the default of the diet, marked "Padrão", and options can be reordered.

Approved differences from the static mockup: remove buttons for day type, meal, option, and food; optional notes; a confirmation before leaving with unsaved changes; removing a meal names the day types that use it.

The editor follows the [training plans page](planos.md) and the content-page rules of the [style guide](guia-de-estilo.md#content-pages--2026-12-15): one 768 px column, design system `Card`, `Field`, `Input`, `Textarea`, `Button`, `PendingButton`, `Dialog` (also for confirmations), and `Empty`. Touch targets follow the [measures](medidas.md). The app never calculates or suggests calories, nutrients, or equivalent foods, and a plan written by the person is never shown as reviewed by a professional.

## 1. Enter and choose

Route proposal: `/programs/nutrition`, reached from **Programas** with a "Treino · Alimentação" switch at the top, so training keeps `/programs`. The nutrition page of the day (KZ-E07-T01) links here when there is no plan.

| State | What the person sees |
| --- | --- |
| No plan | `Empty` with "Você ainda não tem um programa alimentar"; "Novo programa" stays beside the search. No example plan is offered. |
| Plans | The same list and card as the training plans: the active plan first, marked "Ativo"; then the others, with a search by name. Each card shows the name, a pencil that renames the plan, and the number of day types and of meals. The whole card opens the plan, where "Editar" is. The "⋯" menu, in the top right corner, holds "Tornar ativo" and "Excluir". "Excluir" asks first and hides the plan: the meals already recorded stay. The active plan is not deleted; a notice asks to make another plan active first. |
| Imported plan | Same card. The detail shows the approval and use policy copied from the import, labelled as written in the plan file. |

## 2. Read a plan

The detail lists the day types in plan order. Each day type shows its meals in order, and each meal its options with their items as "quantidade unidade de alimento", for example "2 fatias de pão integral". A blank time, energy range, or note is simply not shown; the page never shows "0 kcal" or a placeholder value. A plan written in the app shows "Escrito por você" and no professional status.

## 3. Create and edit

"Editar" opens the editor on the revision shown. The editor has three levels, each on the same page:

1. **Plan:** name (required, up to 80 characters).
2. **Day types**, in order: name (required), optional energy range (minimum and maximum kcal, both or neither), optional note. Each day type chooses, with checkboxes, which meals of the plan it uses.
3. **Meals**, in order: name (required), optional time (`HH:MM`), "Obrigatória" switch, optional note. Each meal has options in order: name (required), optional note, and items. An item has a food (required), an optional quantity, and an optional unit. Quantity is text, so "3-4" and "a gosto" are allowed.

Ordering uses "Subir" and "Descer" buttons, which work by keyboard and touch. Removing a meal that a day type uses lists those day types in the confirmation. On a phone, one meal opens at a time; the others show a one-line summary with the number of options.

## 4. Save, conflict, and activation

- "Salvar programa" sits in a bar fixed at the bottom of the editor; on a phone the bar stays above the bottom navigation.
- "Salvar programa" stores the whole plan in one request with a repeat-safe key and the revision the edit started from. The button shows "Salvando…" and the page announces "Salvo" only after the server answers.
- Invalid fields keep their values; focus moves to the first error, and the error sits under its field.
- If someone saved a newer version meanwhile, the editor keeps what the person typed and shows "Este programa mudou desde que você abriu" with "Ver versão nova" (opens it in a dialog, read-only) and "Manter minhas alterações" (saves again against the newer revision).
- A meal already recorded keeps showing what was planned that day: saving a plan with recorded meals creates a new version instead of changing the old one.
- "Tornar ativo" opens a dialog naming the plan that will stop being active. Confirming changes the active plan of the workspace only.
- Leaving the editor with unsaved changes asks for confirmation.

## 5. Widths

At 390 px the editor is one column, buttons are at least 44 px tall, and the save button stays at the bottom of the page. At 1280 px the column stays 768 px wide; nothing moves to a second column.

## Points for the owner

- Saving the active plan in a state below the activation minimum is refused with a message, and what was typed stays on screen. The owner did not decide this case.
- Food, quantity, and unit stay free text until the food search arrives.

## Questions of the proposal (answered on 2026-12-22)

| Question | Recommendation |
| --- | --- |
| Where does the editor live: `/programs/nutrition` under Programas, or under the nutrition page? | Under Programas, beside training, so plans are always edited in one place. |
| Can a plan be saved while incomplete (no day type, no meal)? | Yes, with a name only; activation requires at least one day type with one meal that has one option. |
| Are carbohydrate modules editable in the app? | Not in this task. Keep them on imported plans only; they need their own definition before a person writes them. |
| Are times per day type (timing rules) editable? | Not in this task. A meal has one optional time; imported timing rules stay read-only. |
| Can an imported plan be edited? | Yes: the edit creates a version written in the app; the import keeps the original version. |
| Duplicate, archive, and delete a plan? | Leave out of this task; they need their own rules for recorded meals. |
| Does an import replace a plan the person chose in the app? | No. The import activates its plan only when the workspace has no active nutrition plan. |

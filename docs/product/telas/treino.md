# Training page

- **Type:** Product.
- **Area:** Training execution.
- **Related tasks:** KZ-E06-T37.

[Screen map](README.md) · [Plans](planos.md) · [Workout execution](execucao.md) · [Style guide](guia-de-estilo.md)

"Treinos" (`/training`) shows the workouts of the active training plan. The owner approved the clickable prototype on 2026-12-22. Choosing, activating, and naming plans stay in [Plans](planos.md).

## Entry and navigation

The main navigation has four items, in this order: "Alimentação", "Treinos", "Agenda", and "Planos". "Agenda" keeps its address, `/workout`. On a phone the four items share the bottom bar; on a desktop they stay in the header.

## Content

| Part | What it shows |
| --- | --- |
| Header | The name of the active plan as the page title, and its number of main workouts below. A plan without a name shows "Plano sem nome". "Trocar plano" opens Plans. |
| Workouts | Every main workout, in plan order, with the letters A, B, C…, the name, the exercise count, and the planned duration. |
| "Aquecimentos" | The warm-ups of the plan, in their own section. The section is left out when there are none. |

The cards show the same content as the plan page. The page edits, renames, deletes, and activates nothing.

## States

| State | What the page shows |
| --- | --- |
| No active plan | "Nenhum plano ativo", with a link to Plans. The title "Treinos" is there only for screen readers. |
| Active plan without main workouts | "Este plano ainda não tem treinos", with a link to Plans. The title is still the plan name, without the workout count, and its warm-ups still show. |

The active plan is the one Plans marks as "Ativo". A plan saved in the app shows its current composition. If an earlier composition of that plan is the active one, Plans marks no plan and its workouts cannot start, so this page also shows no active plan. Activating the plan again in Plans fixes it.

## Opening a workout and going back

A card opens the existing workout page, `/plans/[planId]/[sessionId]`, where a main workout starts. The card adds `?from=training` to the address.

- With that value, "Back" returns to `/training`, its label is "Voltar aos Treinos", and "Treinos" stays the current navigation item.
- Without it, or with any other or repeated value, "Back" returns to the plan and "Planos" is current. The value only selects a known page; it is never used as an address.
- When the workout page redirects to the current composition of the plan, it keeps the value.

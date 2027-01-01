# Guia de estilo para o @fradelli/ui

- **Tipo:** Produto.
- **Área:** Design system.
- **Tarefas relacionadas:** Vínculo formal não identificado; não inferir status de tarefa.

> Fonte local de integração visual atual: Mira/Lucide/IBM Plex Sans/Figtree. Componentes e tokens pertencem ao design system; comportamento pertence às telas. A aparência histórica de vidro/Phosphor não prevalece. O worktree consome prévia por tarball local: isso não comprova release publicado. Antes da entrega, consumir versão exata publicada, atualizar lockfile no trabalho de código e validar instalação limpa, teclado/toque e desktop/mobile. Esta revisão não altera dependências nem publica o pacote.

Diretriz aprovada para a reconstrução do pacote. O Kaizen é o aplicativo de referência para esta etapa. O guia descreve o resultado desejado e serve para adoção posterior nos demais aplicativos.

## Origem e distribuição

Refazer **todos os componentes já exportados** pelo pacote usando as receitas oficiais do shadcn/ui geradas com o preset `b1HwjY1BI0`. Incluir também o catálogo oficial da base escolhida. Quando faltar equivalente direto, compor as primitivas do preset. Registrar a versão do gerador, a base e a origem de cada receita. Base UI continua como proposta.

**Regra permanente.** O aplicativo consulta primeiro o catálogo público de `@fradelli/ui`. Se faltar um componente, procurar a receita oficial, incorporá-la no repositório do design system, aplicar o tema, documentar, exportar e publicar. Quando precisar de uma composição reutilizável, construí-la no pacote sobre essas primitivas. O aplicativo consome a versão publicada e define as regras de negócio, como iniciar o descanso ao confirmar uma série.

## Tipografia, ícones e densidade

Usar IBM Plex Sans em textos, campos e controles, Figtree nos títulos e Lucide nos ícones. Usar algarismos de largura fixa em cronômetros. A escala de referência em pixels CSS é 24/32 para título de página, 20/28 para seção, 16/24 para leitura, 14/20 para controles e 12/16 para legendas. A barra no par indica a entrelinha.

Usar `Button`, `PendingButton` e `NavigationItem` do pacote. A variante padrão do Mira mede 28 px de altura e a variante `icon` mede 28 × 28 px. O aplicativo escolhe a variante e posiciona o controle no layout. Altura, padding, fonte, raio e tamanho dos ícones vêm da receita. Controles só com ícone precisam de nome acessível e espaço suficiente para acionar cada alvo por toque.

Na prévia local, a propriedade `tone` de Button e PendingButton usa os tons `neutral`, `general`, `navigation`, `start`, `warm`, `cool` e `danger`. A folha de estilos de `@fradelli/ui` exporta fundo, borda, hover e foco de cada tom. NavigationItem aplica o tom de navegação quando o link tem `aria-current="page"`. Hoje e o seletor de visão usam `neutral`, as setas combinam `neutral` com `ghost`. O Kaizen não usa `general` nem `start`: veja [Buttons](#buttons--2027-01-01).

## Tema escuro e cores semânticas

Usar grafite próximo de `#191919` no fundo e superfícies discretas para agrupar conteúdo. Cards agrupam itens relacionados. O conteúdo principal ocupa a página diretamente. Quando houver transparência, manter a superfície próxima à cor de fundo.

| Intenção | Uso no Kaizen | Fundo | Borda | Hover | Foco |
| --- | --- | --- | --- | --- | --- |
| control.neutral | Hoje e seletor | #29292C | #202023 | #343438 | #A7A7AE |
| navigation.selected | Seção principal ativa | Neutro primário | Neutro primário escurecido em 12% | Neutro primário escurecido em 6% | Token de anel de foco |
| phase.warmup | Aquecimento | #E5BA9C | #AC8C75 | #EAC6AD | #FBE3D2 |
| phase.training | Treino principal | #A9C5E8 | #7F94AE | #B8CFED | #DEEBFF |
| action.destructive | Confirmar exclusão ou descarte | #E8A0A6 | #AE787D | #EDB1B6 | #FFDBDE |

Texto claro sobre superfícies escuras e grafite sobre pastéis. Conferir o contraste de cada par. Controles preenchidos e cards coloridos usam borda mais escura da própria família e foco mais claro. Cards sobre a grade podem usar sombra discreta para indicar elevação, inclusive quando um evento ocupa parte da área de outro.

## Estados e composição

Na agenda, todos os tipos de atividade usam Card, CardHeader, CardTitle e CardDescription de `@fradelli/ui`. O título mantém a tipografia do preset Mira também quando aciona um diálogo ou navega para o treino. Horário e estado compartilham o estilo de descrição. A grade controla posição, duração e espaço disponível para as ações.

- Aplicar raio, sombra, borda, espaçamento e tratamento de hover da receita efetivamente gerada para cada componente. A tabela define as cores por intenção. Qualquer gradiente precisa ter origem na receita. Capturas servem para comparação visual.
- Setas anterior e seguinte usam Button ghost, transparente em repouso. Botões e links apresentados como botões usam cursor de seta, hover em dispositivos compatíveis e foco visível por teclado. Seleção e indisponibilidade também precisam de estado acessível.
- Dropdown Menu exibe a seleção com marca e os atalhos implementados alinhados à direita. Tooltip complementa o nome acessível. No toque, as ações devem ser compreensíveis e acionáveis diretamente.
- Dialog usa a composição do preset para fundo, superfície, título, fechar e rodapé de ações. Alert Dialog explicita a consequência de uma ação destrutiva. Ao fechar, devolver o foco ao acionador.
- Field agrupa rótulo, controle, ajuda e erro. Usar Input, Select, Textarea, Checkbox ou Switch conforme a interação. Identificar claramente foco, erro, seleção e indisponibilidade.
- Collapsible mostra o acionador apenas quando o conteúdo puder ser recolhido. No Kaizen, aquecimento isolado fica aberto. A regra de apresentação de cada tela pertence ao produto.

### Content pages — 2026-12-15

Approved by the owner on 2026-12-15 (KZ-E10-T09). The shared pieces are listed in the [component inventory](componentes-shadcn.md#screen-standardization--2026-12-15-kz-e10-t09).

- Content pages use one column, 768 px wide, with 24 px between blocks. The app shell already pads the sides.
- A page title is 24/32 (`fd-text-section`). A list page whose content explains itself, such as Plans, has no visible title; the title stays for assistive technology.
- A section title is 20/28 (`fd-text-card`), the same for every section of a page.
- A marker is a 40 px tile with a 20 px icon or a letter. It centers on the title and the line under it, in headers and in cards.
- A card that opens a page is the design system `Card`, solid and compact. The whole card is the link, with no chevron. Its actions live in an [`EllipsisVertical` menu](#menu-icons--2026-12-30) on the right; an action that is not available yet shows disabled, with "Em breve". An action refused in this state, such as deleting the active plan, stays enabled and opens a notice that says what to do first.
- Facts under a card title, such as the exercise count and the duration, have an icon each and are separated by a dot.
- Empty, missing, and not-yet-built states use the design system `Empty`.
- The workout clock uses fixed-width digits in the information color, and sits on the line of the values beside it.
- A count beside a name uses the size of the name, so both sit on one line.
- `text-[…]` sizes are not used; `text-xs` stands in for the missing 12/16 caption token.

### Menu icons — 2026-12-30

Approved by the owner on 2026-12-30.

- `EllipsisVertical` opens the actions of one item or page, through `MoreActionsMenu`.
- `Menu` (hamburger) only opens hidden app navigation. Kaizen has none, because its navigation is always visible.
- A choice of value uses `ChevronDown` or the value itself. A side panel uses an icon of the panel or its content.
- `ArrowLeft` marks every way back, through `BackButton`.
- `GripVertical` tells that a card can be dragged, on the handle of `SortableRow`. The handle also takes the keyboard.

### Buttons — 2027-01-01

Approved by the owner on 2027-01-01 (KZ-E10-T17). The buttons follow the shadcn Mira recipe and look like the bottom navigation.

- The main action is light: `Button` with `variant="default"` and no `tone`. No button is purple or green.
- The selected answer of a switch, a tab, or a group is light too, as the current page in the navigation.
- Back and the other icon actions at the top of a page are transparent: `variant="ghost"` and `size="icon"`.
- The top of a workout shows only icons, at every width, and one light button: start, finish, or continue.
- While a workout runs, "Editar" and "Descartar treino" are in the "⋯" menu. Before the start, "Editar" is the pencil.
- Save, cancel, and add keep their text, because an icon alone does not say what it saves or adds.
- `tone="danger"` is for an action that loses something.
- An icon-only button has an accessible name and a `ControlTooltip`.

## Barra persistente de execução — decisão de 13/11/2026

A retomada de treino usa Item Mira e StatusIndicator do pacote. O estado ativo
tem indicador verde com pulsação suave; pausado tem indicador estático e texto.
Essa pulsação é uma exceção explícita à apresentação estática e é desativada
quando o usuário prefere movimento reduzido. Não anunciar o timer a cada segundo.
O Kaizen fornece nome, tempo e ações, fixa a barra acima da navegação/área segura
e não reserva espaço que empurre ou encolha a página. O descarte continua sendo
ação independente, com confirmação, sem elementos interativos aninhados.

## Ajustes aprovados do executor — 13/11/2026

- Unilateral: E/input e D/input lado a lado em português; L/input e R/input em
  inglês. O cabeçalho de repetições abrange duas colunas, com largura equivalente
  à coluna de carga em cada subcoluna. Bilaterais mantêm um campo de repetições.
- Área externa, conteúdo central e cards de exercício usam a mesma superfície
  mais escura exportada pelo DS, com bordas e espaços distinguindo os grupos.
- Carga indisponível usa Input desabilitado: sem foco, edição, cursor de texto ou
  abertura de teclado. O contrato de envio é preservado pelo domínio consumidor.

A implementação destes ajustes segue o [plano do executor](../../plans/design-system/AJUSTES-DO-EXECUTOR-MIRA.md). A nova
regra de contagem por medidas e ✓ exclusivo para descanso está registrada no
[plano de execução de séries](../../plans/training/TRAINING-SET-EXECUTION-AND-HISTORY-PLAN.md#contagem-por-medidas--13112026).

## Component patterns

Look here before writing interface code, then follow the playbook standard `standards/frontend/component-reuse.md`. Add or update a row when a delivery extracts a component or creates one that other screens can use.

| Need | Use | See it in |
| --- | --- | --- |
| Page with a title and an action | `PageLayout` and `PageHeader` | Alimentação do dia |
| Move between dates | `DateStepLink` and `DateTodayControl` | Agenda, Alimentação do dia |
| Tooltip with a keyboard shortcut | `ControlTooltip` | Agenda |
| Card with a status and a switch | The exercise card pattern: `Card` with a colored edge and `Switch` in the header | Treino, Alimentação do dia |
| Rows with an input and a check | The columns of the set table: `Input` in one column and `Checkbox` at the end | Treino, Alimentação do dia |
| Unit or detail of a row | A line below the name in secondary text | Alimentação do dia |
| Choose among cards of one group | `NutritionOptionCarousel`; move it to `src/components/shared/` when a second screen needs it | Alimentação do dia |
| List of plans, with switch, search, and "Novo programa" | `PlanList`; a new kind of plan passes its data and texts | Programas de treino, Programas alimentares |
| Card of a list that opens a page, such as a program or a workout | `ItemCard`, the only file that builds it. Pass data: marker, name, badge, facts, renaming, order, and actions. A part without data is left out. The card takes numbers, never a ready sentence, and decides the order, icons, and texts of the parts. `locked` keeps every control in its place, unavailable. The "⋯" menu stays centered in its height | Programas de treino, Programas alimentares, Programa, Treinos |
| Choice among a few values | `SelectField`, the list of the design system; in the schedule, `ScheduleSelect`. Older forms still use `NativeSelect` | Exercise picker |
| Choice in a long list | `SearchSelect`: typing narrows it, and the options stay under their groups | Exercise picker |
| Choose several values from a long list | A panel from the bottom with a search, one line per category that opens its options, and "Todos de…" for the whole category | Equipamentos no seletor de exercícios |
| Rename where the name is | `EditableText`, a pencil beside the text | Programas, treino |
| Order a list by dragging | `SortableList` and `SortableRow`, from `src/components/shared/`; an `ItemCard` needs only `order` inside the `SortableList`. A row moves from any place of it, or only from its handle with `pointerArea="handle"`; by keyboard with Space on the handle or Alt+↑/↓; and from its menu, with the `moves` that `SortableRow` gives. A button inside a row takes `data-no-drag`. A row that cannot move now is `fixed` and has no handle | Programa, treino |
| Any other drag | `DragProvider`, `DragCopy`, and `dragItemClassName` of `@fradelli/ui/drag-and-drop`, with `useHeld` from `src/lib/drag/` for `data-held`. They decide the gestures, the copy, and the dashed outline; follow the playbook standard `standards/frontend/drag-and-drop.md` | Agenda, tarefas |
| Set of a workout, planned or done | `TrainingSetHead` and `TrainingSetRow`; `TrainingSetPrevious` for the last result | Treino |
| The workout, in every moment | `WorkoutContainer`, which keeps one `WorkoutScreen` with its `WorkoutExercises` mounted: creating, saved, scheduled, in progress, and completed. A saved workout opens to read, with "Iniciar treino" and "Editar"; a new one opens in the edit. "Editar" shows the removals, the rest field, and the handles | Programa, agenda, treino |
| Switch between training and nutrition plans | `PlanDomainSwitch` | Programas |
| Empty or missing state | `PageState` | Alimentação do dia |
| Page that failed to load | `RouteError` | Alimentação do dia, Treino |
| Question before an action, or a notice with one button | `ConfirmDialog`: safe answer first, action last, `danger` when something is lost | Agenda, Programas, Treino |
| Make a plan the active one | `PlanActivateDialog` | Programas |
| Delete a plan or a workout of a plan | `PlanDeleteDialog`: a `danger` `ConfirmDialog` that names it and says what the history keeps | Programas |
| One sentence about what a person just did | `ActionMessage`; with a title or buttons, `Alert` | Agenda, Treino, Alimentação do dia |
| Loading a page | `RouteLoading` | Alimentação do dia |

## Revisão antes de publicar

Comparar os componentes com o preset gerado e com as adaptações registradas neste guia. Conferir no Kaizen o tema, os estados, a navegação por teclado, o retorno do foco, nomes longos, zoom e toque em desktop e celular. Publicar componentes, tipos e tema na mesma versão. [Plano de adoção no Kaizen](componentes-shadcn.md)

# Página de programas · experiência e primeira jornada

- **Tipo:** Produto.
- **Área:** Autoria de programas.
- **Tarefas relacionadas:** KZ-E06-T31, KZ-E06-T54, KZ-E06-T66, KZ-E10-T15.

A click or tap on the card opens the workout. Dragging it from any place but its pencil and its menu changes the order, and the drop opens nothing. The handle does the same by keyboard, and the “⋯” menu has “Duplicar”, “Mover para cima”, “Mover para baixo”, and “Excluir”. There are no arrow buttons and no separate buttons to open or reuse a workout.

Proposta de produto para implementação. Complementa o [modelo de treino](../../architecture/MODELO-DE-TREINO-PROPOSTO.md). A unidade de edição é o programa do workspace. A unidade de prescrição é a série de um exercício.

## 1. Entrar, escolher e administrar

**Order of the programs (owner decision, 2026-12-31, KZ-E06-T66).** The cards of the programs move as the cards of the workouts do: by dragging the card, by keyboard on the handle, and from the "⋯" menu. It works the same for training and nutrition.

- The order is saved at once and stays after a reload, a rename, and a save. A new program enters right below the main one.
- The program left at the top becomes the main one, after the confirmation that names the one it replaces. Giving up returns the card to its place.
- A nutrition program that is not complete cannot be the main one. The drop at the top says why, and the card returns.
- During a search the cards do not move, because the list is not complete.

Entrada proposta: **Programas** na navegação principal, rota /programs. A lista abre mesmo sem programa principal. Com lista vazia, apresenta “Novo programa”. Com dados, exibe primeiro o principal e depois os demais na ordem da pessoa (KZ-E06-T66); “Arquivados” abre a lista recolhida. Cada card mostra nome, quantidade de treinos e estado. O clique abre o programa. “Novo programa” cria e salva o card na lista com o primeiro nome livre entre “Programa 1”, “Programa 2” e assim por diante. O título fica selecionado para edição. Enter ou sair do campo confirma. Esc conserva o nome sugerido. O primeiro programa criado vira o principal automaticamente. Cada novo programa entra na segunda posição e preserva o principal.

| Ação | Resultado esperado |
|---|---|
| Criar | Abrir editor com foco em “Nome do programa”. A primeira gravação cria um programa disponível e retorna seu endereço permanente. |
| Abrir e editar | Abrir o programa já editável, numa cópia de trabalho baseada na revisão exibida, sem botão “Editar” (revisão de 29/12/2026). “Salvar programa” publica; sair com mudanças pede confirmação. Com treino em andamento ou pausado, só o executor edita (seção 3). |
| Duplicar | Criar programa disponível com nome editável, mesma composição e vínculos independentes. Os vínculos podem apontar para a mesma revisão imutável. Agenda de ocorrências concretas, resultados e notas pessoais ficam no original. |
| Definir como principal | Exibir qual programa será substituído. Confirmar troca o ativo em uma transação por workspace. A agenda resolve o novo programa nas próximas datas; ocorrências iniciadas ou concluídas preservam sua origem. Datas com exceções manuais precisam ser reconciliadas antes da integração da agenda. |
| Excluir | Pelo “⋯” do card na lista, para treino e alimentação, ou do topo da página do programa de treino, com confirmação (KZ-E06-T32). O programa some da lista, do endereço, da ativação e do renomear; as versões ficam, então treinos feitos, refeições registradas e a agenda continuam legíveis. O programa principal não é excluído: um aviso pede para tornar outro programa principal antes, e o servidor também recusa. Excluir e ativar bloqueiam o mesmo workspace, então nunca acontecem ao mesmo tempo. Importar de novo não traz de volta nem ativa um programa excluído. |
| Excluir ou vincular um treino | O “⋯” do card do treino, na página do programa, tem “Excluir”; o do aquecimento também tem “Vincular a um treino”, com um seletor nativo dos treinos principais; o aquecimento vinculado passa a ser o sugerido, e os outros continuam na lista. Os dois salvam uma composição nova, então o programa principal recusa, como qualquer edição, e o aviso pede para tornar outro programa principal antes. |
| Arquivar | Retirar da lista principal, manter consulta histórica. Para arquivar o ativo, oferecer escolher sucessor ou confirmar que ficará sem programa principal. Restaurar retorna o programa à lista disponível. |

A página precisa incluir os programas importados já disponíveis no workspace. Ao editar uma prescrição importada, a gravação cria uma revisão operacional. A importação de um mesmo commit preserva a escolha ativa e as revisões do usuário.

## 2. Montar o treino

No editor, o nome do programa e a lista ordenada de treinos ficam no primeiro nível. “Adicionar treino” pede o nome do novo treino. O treino abre com nome e blocos. Um exercício avulso entra num bloco simples implícito. “Adicionar bloco” permite nomear e configurar preparação, alternância ou circuito. A interface mostra grupos explícitos quando ajudam a entender a ordem de execução.

Fluxo da primeira entrega: “Novo programa” → renomear no card (opcional) → abrir o card → “Adicionar treino” → nome do treino → a tela do treino, vazia. O catálogo não abre sozinho; “Adicionar exercício” abre a busca (seção 5).

**Uma só tela de treino (revisão do dono, 29/12/2026).** Criar, ver e executar um treino usam a mesma tela, com a estrutura do visualizador e do executor atuais: cabeçalho com nome, contagens e estado; controles “Iniciar treino”, “Pausar treino”/“Continuar treino”, “Finalizar treino” e “Descartar treino”; um cartão por exercício, com borda de estado, ações e linhas de série. Um único renderizador e os mesmos controles de edição servem aos três estados; não existe editor separado. Nos três estados é possível: “Adicionar exercício”, remover, substituir e reordenar exercícios; adicionar, remover e reordenar séries; editar tipo, dose, carga prevista e descanso prescritos. Carga e dose feitas, ✓ e o timer de descanso aparecem só na execução.

| Estado | Mudança de prescrição ou composição |
|---|---|
| New workout | Opens in the edit: the removal of each set, the rest field, and the handles are there. "Iniciar treino" shows only after "Salvar". |
| Saved workout, not started | Opens to read, with "Iniciar treino" and "Editar". Nothing changes and nothing is recorded there. "Editar" opens the edit, with "Salvar" and "Cancelar". Going back with changes asks to keep editing, discard, or save. "Iniciar treino" runs it on the same screen and puts it on today's schedule, with no dialog and no question about the warm-up; the linked warm-up goes along. |
| Workout on the schedule, not started | The same. "Salvar" changes the program, and this activity uses the new version. Completed workouts keep theirs. |
| In progress | Load, reps, ✓, and "Adicionar série" work directly. Every other change goes through "Editar" (section 3), in the "⋯" menu. |
| Paused | Nothing records or changes: the sets, the ✓, the notes, the warm-up, "Adicionar série", and "Editar" wait for "Continuar treino". What was typed stays. Finishing and discarding work. |
| Completed | The same cards, read only, with what was recorded. "Corrigir avaliação" and "Corrigir exercício" change the record. |
| Outro treino em andamento | Somente leitura, com o aviso de bloqueio e “Retomar”. |
| Treino iniciado em outro aparelho ou navegador | Já em andamento ou pausado, com o tempo certo e o menu “⋯” com “Editar” e “Descartar treino”. As séries registradas ficam no aparelho de origem. |

**One mounted screen (owner decision, 2026-12-30).** Starting, editing, and finishing a workout do not open another page, from its program or from the schedule. The address, the scroll, the title, the exercise cards, and an open warm-up stay; only what belongs to the moment changes.

- "Iniciar treino" starts the clock at once, before the server answers. "Pausar treino", "Finalizar treino", and the "⋯" menu take its place, and the keyboard focus moves to "Finalizar treino".
- "Pausar treino" stops the clock and the rest, and becomes "Continuar treino" in the same place. The rest goes on with the time that was left. Closing "Finalizar atividade" without saving leaves the workout paused (owner decision, 2027-01-01).
- When the server does not answer, a line in the header says that the workout is saved on this device. Load, reps, ✓, and the note work. "Editar" and "Adicionar série" wait for the server.
- The start goes to the server again when the connection returns, when the app opens or returns to the front, every 15 seconds while the screen is open, and before the workout is finished. It keeps the time the person pressed the button. Sending it twice records one workout.
- When the server refuses the start, the screen says why. Nothing is added to the schedule, and no record is removed before the person resumes the other workout, tries again, or discards this one.
- A reload during the workout opens it running, in the program and in the schedule.
- The back button leads to the page that opened the workout, and the workout keeps running. Without a previous page, it leads to the program or to the day of the workout, following the address.
- Finishing needs the server.

Na criação, visualização e execução, o botão “+ Adicionar exercício” aparece uma vez após o último exercício e rola junto com a lista. Quando o treino está vazio, aparece logo após a mensagem inicial. O catálogo abre em tela cheia. Equipamentos e grupos musculares abrem painéis inferiores sobre a lista. Não há menu lateral. Selecionar o exercício define as medidas pertinentes. “Adicionar série” insere uma linha editável. A linha anterior pode fornecer valores iniciais de prescrição. Cada linha mantém identidade própria ao mudar de posição. Ações de mover para cima/baixo também funcionam por teclado. Remover um exercício com séries mostra o que será removido.

| Ordem | Tipo | Dose prescrita | Carga prevista | Descanso |
|---|---|---|---|---|
| 1 | Aquecimento | 10 repetições | 20 kg | 45 s |
| 2 | Trabalho | 12 repetições | 40 kg | 90 s |
| 3 | Trabalho | 8 repetições | 50 kg | 120 s |

Para drop set, “Adicionar etapa” cria outra dose e carga dentro da mesma linha de série. Há um descanso ao final do conjunto. Para unilateral, rotular kg por lado e permitir doses distintas à esquerda e à direita. Para medida por tempo ou direção, trocar rótulos e campos conforme o contrato do movimento. Campo de carga inaplicável fica oculto. Carga alvo em branco admite decisão na execução; 0 kg é um alvo explícito. No celular, expandir uma série por vez, preservando o resumo e a ordem das demais.

## 3. Editar com segurança

Durante a criação ou enquanto houver alterações não salvas, ocultar “Iniciar treino”. Só oferecer o início depois que “Salvar programa” confirmar a gravação do treino com exercícios. Salvar não inicia a execução.

- Antes de iniciar um treino, salvar o editor publica a composição inteira atomicamente. Se outra edição mudou a revisão, manter as entradas e oferecer conferir a nova versão.
- Enquanto houver treino em andamento ou pausado, Programas permanece consultável. Desabilitar mutações com a mensagem “Finalize ou descarte o treino em andamento para editar o programa” e um atalho de retomada. Conferir o bloqueio também no servidor ao salvar, inclusive se a edição começou antes do treino.
- During a workout (owner decision, 2026-12-30), "Editar" in the "⋯" menu opens the whole workout for editing. Each set gets a removal at the end of its row, and the rest of each exercise becomes a number in seconds. Exercises can be added, replaced, duplicated, moved, and removed, and sets can be added, moved, and removed.
- "Salvar" asks once whether the edit applies to "Somente neste treino" or "Neste e nos próximos". "Cancelar" drops only that edit. What was already recorded stays in both cases.
- While editing, nothing can be recorded: load, reps, ✓, the exercise switch, and the note are locked, and "Pausar treino", "Finalizar treino", and "Descartar treino" are hidden.
- "Finalizar treino" only ends the workout. It never asks about the program.
- "Adicionar série" outside "Editar" adds a set to this workout only, without a question.
- Removing a set that is already checked asks for confirmation.
- The rest belongs to the exercise. Changing it changes every set of that exercise. No dialog edits a set or a rest.
- "Substituir exercício" opens the catalog filtered by the main muscle group of the exercise. The person can remove the filter.
- “Somente neste treino” muda apenas a composição da ocorrência, guardada à parte da prescrição do programa. “Neste e nos próximos” aplica a mesma edição hoje e publica só ela no programa, localizada por IDs estáveis; edições anteriores feitas só hoje não são levadas junto. O que foi publicado continua no programa se o treino for descartado.
- Dependências ausentes seguem o [modelo de treino](../../architecture/MODELO-DE-TREINO-PROPOSTO.md#transações-rascunho-e-falhas), item 4. Se a operação depende de exercício ou série criados só hoje, a tela lista o que será incluído no futuro e pede confirmação conjunta. Para mover em relação a um vizinho ausente, pede uma posição válida na lista futura. Remover, substituir ou mover algo que já não existe no futuro vale só hoje, e a escolha informa isso. Remover medidas já digitadas avisa o descarte.
- Carga e dose realizadas, ✓ e timer de descanso pertencem à execução e nunca perguntam o alcance. Informar carga e dose realizadas integra o registro da execução.
- O histórico mostra prescrição inicial, composição adaptada e resultado. Renomear, arquivar e trocar o programa principal preservam as referências usadas pelas ocorrências concluídas.

## 4. Primeira entrega vertical

**Cenário de aceite:** criar “Força na areia”, adicionar “Força A”, buscar “squat” e incluir agachamento, filtrar Halteres + Glúteos e adicionar dois exercícios em ordem sem duplicar, e prescrever as três linhas da tabela. Salvar, sair para a lista, recarregar, abrir o programa por sua URL e conferir ordem, tipos, doses, cargas e descansos. Editar somente o descanso da segunda linha para 75 s. Reabrir e verificar 45/75/120 s. Repetir o envio de criação deve retornar o mesmo programa.

| Ordem | Trabalho | Verificação para avançar |
|---|---|---|
| 1 | Implementar programa do workspace, vínculo de treino e primeira revisão com bloco, exercício, série e etapa. Importar o catálogo completo (1387/179/44) de forma reproduzível e mapear cada exercício para o executor. | Banco vazio reconstruído a partir do repositório tem as três contagens e permite selecionar agachamento; exercício sem mapeamento não é salvável. |
| 2 | Implementar leitura da lista/detalhe e comando transacional de criação/edição com chave idempotente, revisão esperada e workspace resolvido no servidor. | Falha na terceira série não deixa programa parcialmente salvo. Duas edições concorrentes não se sobrescrevem. |
| 3 | Implementar editor e navegação com as exportações Mira instaladas: Button e PendingButton para ações, Field/Input e NativeSelect para prescrição, Card e Accordion para agrupamento e telas cheias para seleção, filtros, detalhes e confirmações, inclusive no desktop. Reaproveitar a tela do treino e o executor, sem editor separado. Usar traduções pt/en, foco após inserção/erro e retorno ao acionador. | Completar o cenário de aceite em desktop e celular, também via teclado. |
| 4 | Conectar início, pausa e encerramento do executor ao bloqueio durável. O rascunho atual vive no navegador. Uma consulta isolada ao banco hoje não identifica todo treino ativo. | Abrir o editor numa aba e iniciar treino em outra impede o salvamento, inclusive por requisição direta. |
| 5 | Integrar os comandos de duplicação, arquivo e ativação à agenda. Hoje o leitor procura PlanActivation por ambiente. Definir uma única resolução do programa principal por workspace e adaptar o leitor antes de disponibilizar a ação. | Ativar B muda a prévia futura; consultar um treino concluído sob A continua exibindo A. |

Não é necessário implementar a agenda inteira para testar a primeira jornada de criação e reabertura. O bloqueio efetivo é condição para liberar a edição em conjunto com o executor existente. O cenário de ativação exige a integração real com a agenda.

## 5. Selecionar exercícios do catálogo

A [biblioteca do Hevy](https://www.hevyapp.com/features/exercise-library/) é a referência principal para busca, filtros e seleção. As [listas de uso frequente do MyFitnessPal](https://support.myfitnesspal.com/hc/en-us/articles/360032624531-How-exercises-get-added-to-your-Most-Used-or-Frequent-list) orientam os atalhos. O visual segue o Kaizen.

Na proposta de 29/12/2026, o editor usa o catálogo completo (1387 exercícios, 179 equipamentos, 44 músculos), substituindo o limite anterior de 64 definições. Pré-requisitos: importação reproduzível do catálogo com IDs estáveis, nomes e aliases PT/EN, equipamentos e músculos primários/secundários; e mapeamento de cada exercício para o contrato de medidas do executor. Exercício sem mapeamento confirmado não pode ser salvo num programa. O [wireframe](planos-wireframe.html) usa um subconjunto de demonstração rotulado.

| Elemento | Comportamento |
|---|---|
| Abertura | Tela cheia dedicada, com foco na busca, em qualquer largura, como no Hevy. Logo abaixo da busca, mostrar “Todos os equipamentos” e “Todos os músculos” lado a lado. Manter “Mais filtros” e detalhes em tela cheia. “Substituir” abre a mesma tela com escolha única e mantém as séries prescritas. “Duplicar com outro exercício” também tem escolha única: insere, logo após o original, uma cópia das séries e observações com o exercício escolhido. |
| Busca | Nomes e aliases PT/EN, sem diferenciar acentos e maiúsculas (“elevação pélvica”, “elevacao pelvica”, “hip thrust”). |
| Filtros | Ao tocar, abrir a lista correspondente de baixo para cima com fundo escurecido, título e marca de seleção à direita. Cada lista tem um campo de busca que filtra enquanto se digita, sem diferenciar acentos. Equipamentos abrem em categorias (Pesos livres, Barras e racks, Máquinas, Polias e puxadores, Bancos e apoios, Barra fixa, paralelas e suspensão, Elásticos, Cardio e condicionamento, Acessórios). Tocar na categoria mostra só os itens dela, com “Todos de…”. As máquinas ficam separadas por região do corpo. Grupos musculares ficam sob Tronco, Ombros e braços, Abdômen e lombar, Quadril e pernas. Uma categoria inteira escolhida aparece como um único chip. “Todos” limpa só essa categoria. “Sem equipamento” indica peso corporal. “Aplicar” confirma a multisseleção. Fechar sem aplicar preserva as escolhas anteriores e a busca. OU dentro do filtro, E entre filtros. Chips ativos removíveis e “Limpar”, que não apaga a seleção. |
| Abas | Todos, Recentes, Frequentes e Favoritos (inspiração MyFitnessPal). Favoritar na linha ou no detalhe. |
| Linha | Nome, grupo muscular, equipamento, favorito e botão de seleção. Sem miniaturas de exercícios. Já no treino: marcado “no treino” e não duplica. |
| Mais filtros | Músculo é uma lista do design system com busca, agrupada por grupo muscular. Músculo, porção e papel devem corresponder ao mesmo registro muscular. Exibir somente porções cadastradas. |
| Detalhes | Atlas muscular do Kaizen, músculos primários e secundários, equipamento obrigatório e alternativas, e marcação de dado inferido versus curado. |
| Seleção | Uma única seleção ordenada sobrevive a trocas de busca, filtro e aba. Só dentro do catálogo, a barra de confirmação mostra a contagem e “Adicionar N”. Confirmar insere uma vez cada, na ordem de seleção, com foco no primeiro. Cancelar não altera o treino; com seleção, pede confirmação. |

Nesta versão, os filtros usam texto e marca de seleção, sem imagens nem espaços reservados. A tarefa KZ-E06-T53 prevê o mascote com a região muscular em destaque e ilustrações dos equipamentos. Não inclui imagens de exercícios.

O nome do treino fica no topo. Logo abaixo vêm os totais e o mapa muscular. Durante a execução, nada da tela anterior sai: coluna “Anterior”, interruptor de concluir o exercício, “Nota”, “Como executar”, “Histórico”, repetições, descanso, prioridade e timer continuam. The planned load and reps of each set are the grey text of its fields until the person records something.

In the edit of a workout, an exercise moves from any place of its card outside its fields, buttons, and sets, and a set moves only by its number. Enter or a click on the number opens the menu of the set, and Space picks the set up. Both menus have “Mover para cima” and “Mover para baixo”. Outside the edit nothing moves.

No treino, cada exercício mostra séries compactas (tipo, dose, carga, descanso) e duplicar treino pelo menu “⋯”. O programa mostra resumo muscular por ciclo, contando séries de músculo primário e secundário separadamente. Em cada série, contar o músculo uma vez pelo papel de maior participação, mesmo quando há duas porções. Distinguir estimativas de dados pesquisados.

**Depois da primeira entrega:** superséries e circuitos, etapas de drop set, exercício personalizado, mídia de execução, cadência na agenda e menus “⋯” (KZ-E06-T32). Essas funções não bloqueiam a validação do seletor.

## Decisões propostas para esta página

Salvar explicitamente, permitir criar um programa sem ativá-lo e manter a página consultável durante um treino são escolhas desta proposta. Para a primeira entrega, recomenda-se permitir salvar programas ainda em montagem pelo nome e exigir um treino prescrito utilizável para ativação. Uma sessão composta apenas de preparação consultiva também pode ser utilizável. Validar nome, referências e consistência de todas as séries presentes antes de salvar; o formulário mantém localmente a linha ainda incompleta após erro.

## Sequência de treinos e programação opcional

O editor permite ordenar os treinos do programa, por exemplo A → B → C → A, e salvar sem escolher datas. A tela do programa mostra o próximo treino. Quem quiser sugestões na agenda pode configurar uma cadência, como dois dias de treino e um de descanso, a data inicial e os dias indisponíveis, como domingo. A agenda também admite horários fixos para quem usa uma rotina semanal.

Regra aprovada: a finalização do treino esperado avança a sequência uma vez. Abrir a prévia, deixar passar uma data ou descartar o treino mantém o próximo item. O calendário projeta as próximas sugestões supondo que a pessoa seguirá a cadência e recalcula a partir do que ela realizou. Depois de dois treinos em dias consecutivos, reservar um dia de descanso. Qualquer dia sem treino, inclusive um domingo indisponível, interrompe a contagem de dias consecutivos.

Exemplo com início na quinta: quinta A, sexta B, sábado descanso, domingo indisponível, segunda C, terça A. Se a pessoa faltar na sexta, sábado oferece B. Domingo encerra a sequência de dias consecutivos e segunda oferece C. Após B, concluir A no lugar de C oferece “Só desta vez” (C continua pendente e depois começa outra volta em A) ou “Alterar a sequência” (revisar a lista e salvar a ordem futura). O histórico registra A. Um descanso após A e os dias indisponíveis adiam a sugestão de B até a primeira data permitida.

# Implementação de programas de treino

- **Tipo:** Plano.
- **Área:** Treino.
- **Tarefas relacionadas:** KZ-E06-T31.

O cartão abre o treino ao toque. Arrastar pela alça muda a ordem, com alternativa pelo teclado e sem botões de seta. O menu “⋯” reúne “Duplicar treino” e “Excluir treino”. Não mostrar botões separados de abrir ou reutilizar treino.

> Reconciliação de 21/11/2026: Base parcial registrada; autoria completa e identidade ainda precisam de recorte formal no backlog. [Escopo e evidências](../RECONCILIATION.md#treino).

Planejamento técnico de 17 de novembro de 2026. A primeira entrega termina quando um plano criado na aplicação pode ser salvo, reaberto pela URL, editado e consultado após recarga. A [experiência aprovada](../../product/telas/planos.md), o [wireframe](../../product/telas/planos-wireframe.html) e o [modelo proposto](../../architecture/MODELO-DE-TREINO-PROPOSTO.md) são as referências de produto. Os nomes de arquivos e contratos abaixo são propostas para implementação.

## Entrega e fronteiras

Neste documento, “plano” nos contratos antigos corresponde a “programa” na interface. A revisão da seção de catálogo prevalece sobre o escopo histórico.

O primeiro incremento cobre programas do workspace, composição e ordenação de treinos, grupos de equipamentos, catálogo com seleção múltipla e prescrição por série. Entrega leitura durante execução e bloqueio transacional de edição. Duplicar, arquivar e ativar planos dependem da identidade e das revisões dessa entrega. Ativação integrada, previsão de calendário, arraste entre dias e decisão após treino fora de ordem vêm depois. A sequência B → A já precisa sobreviver sem dia ou hora. Ocultar controles de programação até existir o consumidor efetivo dessas preferências.

| Ponto do código | Responsabilidade proposta |
|---|---|
| src/app/programs/page.tsx, new/page.tsx e [planId]/page.tsx dentro da mesma rota | Server Components para lista, criação e detalhe. Resolver workspace, buscar apenas dados da tela e responder com notFound para ID ausente ou inacessível. Usar a URL permanente após criar. |
| src/app/programs/plan-actions.ts | Adaptar formulários e comandos, validar origem e entrada com Zod, resolver workspace, invocar o caso de uso, invalidar lista/detalhe após commit. Seguir [training-actions.ts](../../../src/app/workout/training-actions.ts). |
| src/features/training/domain | Contrato de dose e carga, validação da prescrição, ordenação por identidade e compatibilidade. Extrair regras existentes somente quando prescrição e execução compartilham a mesma semântica. |
| src/features/training/application | Casos listTrainingPlans, getTrainingPlan, saveTrainingPlan, searchCatalogExercises e saveEquipmentGroup. Portas focadas nos dados consumidos. A aplicação define a unidade transacional do salvamento. |
| src/features/training/data | Adaptador Prisma server-only específico para planos e consultas ao catálogo. Evitar aumentar o repositório da agenda para acomodar o editor. Projeções pequenas para lista e catálogo. Árvore completa somente no detalhe. |
| src/features/training/ui | Componentes do editor de plano, sequência, editor de treino, catálogo, grupo e prescrição. Uma pasta por componente. Estado interativo junto ao editor. Componentes privados ficam sob quem os usa. |
| App shell, messages/pt-BR.json e messages/en.json | Integrar Programas à navegação, rota ativa e retorno. Traduzir rótulos, unidades, plural, erros e anúncios de reordenação. |

Seguir a [arquitetura do projeto](../../architecture/TARGET-ARCHITECTURE.md). O domínio recebe valores tipados. Componentes cliente recebem dados serializáveis. Consultas iniciais partem do servidor. Para busca interativa, usar paginação e filtros no servidor com resposta vinculada à consulta mais recente. Seleções pendentes sobrevivem a mudança de filtro ou página.

## Persistência e semântica

1. Reutilizar Workspace e o [catálogo Prisma](../../../prisma/models/catalog.prisma). Manter IDs públicos de variantes e equipamentos. Criar plano do workspace com identidade estável, nome e versão concorrente. TreinoPlano liga plano, sessão reutilizável e revisão vigente daquela inclusão. Posição única por plano. Mover o treino muda a posição. Seus IDs e os IDs dos filhos permanecem estáveis.
2. Materializar a árvore imutável revisão de sessão → bloco → item de exercício → série → etapa segundo o dicionário de arquitetura. Usar bloco principal simples para a primeira adição. Preservar campos e blocos de revisões anteriores inclusive quando o editor oferece edição parcial. Uma mudança de ordem dos treinos dispensa copiar séries. Uma mudança de dose gera nova revisão somente do treino afetado. Publicar revisão e atualizar vínculo na mesma transação.
3. Em cada série persistir tipo, posição e descanso após o conjunto. Na etapa, dose tipada, dimensão, alvo e carga decimal opcional. Carga zero, alvo em branco e carga inaplicável precisam sobreviver ao percurso formulário → comando → leitura. Usar string decimal na fronteira com o cliente, converter no adaptador e validar escala. Repetições inteiras positivas, descanso inteiro não negativo, duração e contatos com unidades explícitas. Congelar o contrato utilizado no item. Não interpretar texto livre da prescrição para decidir lateralidade.
4. Grupo de equipamentos tem ID, workspace, nome e versão. Relação grupo/equipamento com chave composta impede duplicatas. Presets são listas de códigos do catálogo validadas no seed. “Salvar e usar” persiste o grupo independentemente de salvar o plano. Guardar preferência de último grupo no workspace e referência opcional por treino quando o usuário a escolher explicitamente. Uma troca para explorar o catálogo modifica o contexto da busca. Editar o inventário preserva a prescrição existente.
5. Conferir com o seed a semântica de CatalogRequirement.configuration e optional. Para configurações alternativas completas, basta uma configuração com todos os requisitos obrigatórios satisfeitos. Acessórios opcionais não bloqueiam. Ausência de dados só indica peso corporal quando a variante o declara. Retornar compatível, incompatível com itens faltantes, ou indeterminado. Filtrar por primaryGroups e pesquisar nomes/aliases a partir de correspondências verificadas. Permitir visualizar todos e escolher conscientemente uma variante incompatível.
6. Garantir pertencimento nas FKs privadas e nas consultas. Bloquear referências cruzadas entre workspaces. Revisões usadas em histórico têm exclusão restrita. Definições importadas mantêm proveniência e IDs externos. Importar como revisão inicial por origem estável, sem reposicionar o ponteiro de uma revisão personalizada em reimportação.

## Gravação, repetição e concorrência

O comando de salvamento contém ID do plano (gerado uma vez na criação), revisão esperada, ID estável da tentativa e a composição ordenada. Cada elemento carrega seu ID lógico. O servidor deriva posições da ordem recebida e rejeita IDs repetidos, referências externas inválidas e IDs pertencentes a outro agregado. Usar limites de payload e coleção proporcionais aos planos reais, definidos a partir das fontes versionadas. Validar o conteúdo inteiro antes de publicar. Um plano em montagem admite nome e sequência vazia. Linha de série iniciada e inválida permanece no rascunho até correção.

Em uma transação PostgreSQL, adquirir bloqueio na linha do workspace, reconhecer primeiro uma tentativa já confirmada com a mesma assinatura, verificar execução ativa, comparar versão e aplicar as mudanças. A revisão publicada registra a chave e assinatura do comando ou usa um registro de recibos por workspace/comando quando a operação só muda a ordem do plano. Preservar recibo mesmo depois de nova edição. Mesma chave e conteúdo devolvem o resultado original. Mesma chave e conteúdo diferente geram conflito. Reordenar com posições temporárias livres ou constraint diferível para que trocar A e B não viole unicidade durante a transação. Uma falha no último item reverte todo o plano.

Distinguir no retorno sucesso, erro em campo identificado pelo ID lógico, conflito de revisão, treino em andamento e indisponibilidade temporária. Em conflito, manter o rascunho e oferecer consultar a versão persistida. Chave de reenvio e conteúdo ficam congelados até chegar confirmação. Uma edição posterior é um novo comando. Estas garantias também precisam valer para a gravação independente do grupo.

## Dependência crítica do executor

Hoje o [rascunho de execução](../../../src/features/training/ui/hooks/use-training-activity-draft/use-training-activity-draft.ts) vive no navegador e a conclusão chega por Server Action. O bloqueio precisa detectar um treino iniciado **em outro dispositivo**. Proposta de incremento coordenado:

- Ao iniciar, fixar ocorrência e revisão original no servidor antes de exibir execução iniciada. Usar o mesmo bloqueio de workspace do salvamento e unicidade de execução ativa por workspace. Repetição do mesmo início recupera a ocorrência.
- Pausa mantém a reserva. Finalizar com sucesso ou descartar explicitamente encerra a reserva. Rede indisponível preserva o rascunho e informa operação pendente. Não liberar a reserva ao fechar uma aba. Se o armazenamento local se perder, oferecer recuperação ou descarte explícito.
- Na transição, reconhecer rascunhos locais anteriores na retomada e reconciliar resultado já concluído antes de registrar reserva. Um rascunho legado nunca sincronizado em outro dispositivo é invisível ao servidor. Para ambientes existentes, finalizar ou reconciliar sessões antigas antes de liberar edição compartilhada. Em desenvolvimento reproduzível, testar também com workspace vazio.
- Se uma aba estiver editando quando outra iniciar treino, a tentativa de salvar conserva as entradas e explica o bloqueio. Uma consulta ao abrir a tela sozinha não resolve a corrida. Manter operantes a leitura do plano e a retomada global.

## Editor e navegação

Criar um rascunho versionado por workspace, ID do plano e revisão-base. Gerar chaves estáveis ao inserir itens. Carregar a versão publicada no servidor e reconciliar o rascunho no cliente após hidratação. Guardar dados parciais localmente e mostrar falha se o armazenamento estiver indisponível. “Salvar plano” publica explicitamente. Ao voltar de um treino ou do catálogo, preservar o estado do plano. Limpar somente o rascunho correspondente ao salvamento confirmado.

Revisão do dono de 29/12/2026: não há editor separado. Criar, ver e executar um treino usam a mesma tela, derivada do visualizador e do executor atuais (TrainingExercise, TrainingLocalExerciseEditor e TrainingActivityControls). Um renderizador de exercício e um conjunto de controles de edição recebem o estado (sem execução, em execução, somente leitura) e uma função de operação. As operações têm identidade estável: editar campo de série, adicionar, remover e mover série, adicionar, remover, substituir e mover exercício. Sem execução, a operação muda a cópia de trabalho e “Salvar programa” publica. No executor, “Editar” reúne as operações numa lista e “Salvar” pergunta o alcance uma vez (decisão do dono, 30/12/2026), como em [Programas, seção 3](../../product/telas/planos.md#3-editar-com-segurança), com os itens 3 e 4 de [Transações, rascunho e falhas](../../architecture/MODELO-DE-TREINO-PROPOSTO.md#transações-rascunho-e-falhas). Contratos de valores previstos e realizados permanecem separados. Anterior, ✓ e timer só existem na execução. Renderizar carga por lado no afundo e omitir campo de carga inaplicável. Usar vírgula decimal na apresentação pt-BR. Drag and drop e botões de mover usam a mesma operação por ID. Manter foco no treino movido e anunciar sua posição. A ordem visual deve corresponder à ordem do DOM.

Revisão de 29/12/2026: o catálogo do editor é o completo (1387 exercícios, 179 equipamentos, 44 músculos) e substitui o limite de 64 definições do executor. Antes do editor: importar o catálogo de forma reproduzível, com IDs públicos estáveis, nomes e aliases PT/EN, equipamento obrigatório e alternativas, músculos primários e secundários e marcação de dado inferido; e mapear cada exercício para medidas, aplicabilidade de carga e lado do executor. KZ-E06-T50 fornece o catálogo e o contrato de medidas antes do seletor de KZ-E06-T31. Exibir “Medidas a confirmar” e impedir seleção e salvamento no servidor quando faltar o contrato. Manter as definições anteriores durante a transição. A execução usa a prescrição por série de T33 e a reserva de T41. T42 coordena a edição direta do programa principal. Não contar distância como repetições. searchCatalogExercises normaliza acentos e caixa no servidor, aplica OU dentro de cada filtro e E entre filtros, e devolve projeção pequena paginada. Recentes e Frequentes derivam do histórico do workspace; Favoritos e ambientes de equipamento são dados do workspace. Manter a seleção por ID público fora da página de resultados. Aplicar músculo, porção e papel à mesma ocorrência muscular. Validar cada configuração completa do ambiente antes de combinar alternativas. Regras de tela em [Programas, seção 5](../../product/telas/planos.md#5-selecionar-exercícios-do-catálogo).

Renderizar “+ Adicionar exercício” uma vez no fluxo da lista, depois dos cartões ou do estado vazio, nos três contextos. O botão rola com o conteúdo. A confirmação da seleção fica no catálogo. O catálogo abre em tela cheia. A busca precede dois botões lado a lado. Equipamentos e grupos musculares usam painéis inferiores modais com opções textuais, seleção múltipla, opção geral e marca de seleção. Preservar a lista abaixo, devolver o foco ao gatilho e descartar mudanças não aplicadas ao fechar. Imagens dos filtros ficam para KZ-E06-T53. Não carregar imagens de exercícios. Criar um treino abre a tela do treino depois do nome, não o catálogo. Manter grupo, busca, filtros e seleção durante a edição. Confirmar seleção insere os movimentos uma única vez, na ordem selecionada, com foco no primeiro exercício adicionado. Ao sair sem confirmar, preservar o plano. Grupos salvos continuam reutilizáveis. Apresentar estado vazio com ação para configurar equipamentos ou limpar filtros. Verificar exports efetivamente disponíveis na versão instalada do design system antes de extrair componentes.

## Sequência de entrega e critérios de saída

| Incremento | Mudança revisável | Evidência para avançar |
|---|---|---|
| 1. Contrato e dados | Inventariar variantes e lacunas de medida, fixar mapeamento do plano importado, modelar tabelas e preparar migration aditiva em banco de teste. Documentar autoria operacional versus seed Git. | Partir de banco vazio, aplicar migrations, carregar workspace e catálogo, importar duas vezes e comparar IDs e contagens. Conferir nutrição e agenda legadas. |
| 2. Reserva de execução | Integrar início, pausa, retomada, conclusão e descarte ao servidor. | Dois clientes disputam início e edição. O resultado respeita a ordem dos commits. Descarte e conclusão liberam a edição uma vez. |
| 3. Leitura e publicação | Implementar adaptadores, casos de uso, Server Actions e leitura por ID. | Criar, editar, inverter dois vínculos, recusar referência alheia, reprocessar resposta perdida e falhar no último item sem estado parcial. |
| 4. Jornada visual | Navegação em /programs, editor, busca do catálogo com filtros, abas, ambientes e seleção múltipla ordenada, prescrição compacta, duplicar treino no menu “⋯”, resumo muscular, com Mira. | Testar por teclado, toque e mouse. Buscar sem acento e em inglês, combinar filtros, adicionar em ordem sem duplicar, cancelar sem efeito, recarregar rascunho, salvar e reabrir pelo detalhe em pt-BR e en. |
| 5. Integração e liberação | Executar fluxo completo, preservar histórico antigo e verificar reimportação após personalização. | Aceite funcional abaixo e gates do projeto. Só então expor edição na navegação de uso normal. |
| Seguinte. Agenda | Consumir vínculo ordenado, ocorrência, revisão e conclusão idempotente. Resolver ativo por workspace. | Usar os [cenários aprovados do calendário](../../product/telas/agenda-sequencia.html), inclusive mover uma ocorrência sem mudar a sequência. |

**Aceite ponta a ponta.** Criar “Força”, adicionar A e B, mover B para a primeira posição. Em A, salvar “Minha academia”, selecionar agachamento e afundo. Prescrever no agachamento aquecimento 10 × 20 kg/45 s, trabalho 12 × 40/90 s e trabalho 8 × 50/120 s. No afundo confirmar kg por lado. Salvar, abrir a URL em outra sessão de navegador e conferir B → A, grupo e séries. Alterar apenas o segundo descanso para 75 s. Reabrir e conferir 45/75/120. Demonstrar em teste de integração que a revisão anterior continua com 45/90/120. Repetir o salvamento simulando perda da resposta. O banco deve conter um único resultado lógico.

Testar invariantes de medidas e compatibilidade em unidade, transações concorrentes em PostgreSQL real e navegação/persistência no navegador. Usar scripts existentes de validação Prisma, integração, estrutura, i18n e CI descritos no [contrato do repositório](../../../CLAUDE.md). Rodar a cadeia completa antes de liberar, incluindo instalação a partir do lockfile e seed em banco limpo. Para reversão no primeiro incremento, retirar exposição do editor e voltar ao leitor anterior mantendo as tabelas e revisões criadas. A recriação de um banco local descartável pode simplificar o ensaio, sem ser requisito do deploy.

## Tela única de treino: cenários de regressão, dependências e limitações

Cenários a automatizar ou repetir no navegador. Os números entre parênteses podem ser conferidos no [wireframe](../../product/telas/planos-wireframe.html).

| # | Cenário | Resultado esperado |
|---|---|---|
| 1 | Novo programa → card salvo com “Programa N” selecionado na lista → abrir card → “Adicionar treino” → nome | Abre a tela do treino vazia, não o catálogo. |
| 2 | Programa salvo → abrir treino → mudar descanso, mover série, substituir exercício | The workout opens to read. "Editar" opens the edit, "Salvar" publishes, and "Cancelar" drops the changes. Going back without saving asks to keep editing, discard, or save. |
| 3 | Seletor em 1440 px e 360 px | Catálogo em tela cheia, filtros de equipamento e grupo muscular em painéis inferiores, sem menu lateral. Testar Todos, Aplicar, Escape e foco. Verificar que o botão de adicionar rola com a lista nos três contextos. |
| 4 | Busca, filtros OU/E, chips, abas, favoritos, ambiente “Casa”, seleção ordenada sem duplicar | Comportamento atual de [Programas, seção 5](../../product/telas/planos.md#5-selecionar-exercícios-do-catálogo) mantido. |
| 4a | Criar treino → adicionar exercício → salvar programa | Antes da confirmação, ocultar o início e impedir execução do rascunho. Salvar não inicia o treino. Exibir o botão apenas para um treino salvo e elegível, sem alterações pendentes. |
| 5 | Iniciar → pausar → retomar → finalizar | Duração ativa desconta a pausa; histórico grava original, adaptado e feito. |
| 6 | In progress, "Editar" → change the rest of an exercise → "Salvar" → "Somente neste treino" | Changes today; the program stays the same. |
| 6a | In progress, "Adicionar série" without "Editar" | The set is added to this workout only, without a question. |
| 6b | "Editar" → try to type a load or check a set | The fields are locked, and "Finalizar treino" is hidden. |
| 6c | "Editar" → remove a checked set | Asks for confirmation first. |
| 7 | "Editar" → several changes → "Salvar" → "Neste e nos próximos" | One question. Changes today and in the program, which does not receive the change of scenario 6. |
| 8 | "Editar" → several changes → "Cancelar" | The workout returns to what it was before "Editar", with everything recorded. |
| 9 | Adicionar série só hoje e depois editá-la para os próximos | A tela lista a série a incluir e pede confirmação conjunta. |
| 10 | Mover para os próximos um exercício cujo vizinho existe só hoje | Pede a posição na lista futura. |
| 11 | Remover para os próximos um exercício criado só hoje | “Neste e nos próximos” desabilitado, explicando que vale só hoje. |
| 12 | Publicar algo para os próximos e descartar o treino | A publicação continua no programa; medidas e mudanças só de hoje somem. |
| 13 | Carga e dose feitas, ✓, ajuste e pular do timer | Nenhuma pergunta de alcance; ✓ fica desabilitado em pausa e o timer congela. |
| 14 | Com treino em andamento, abrir o programa ou outro treino | Somente leitura com o aviso de bloqueio e “Retomar”. |
| 15 | Teclado e leitor de tela | Mover por botões, foco no item movido ou acrescentado, foco devolvido ao campo após a escolha de alcance. |

**Dependências.** A escolha de alcance real precisa da reserva de execução no servidor (incremento 2), de IDs lógicos de exercício e série na composição salva (KZ-E06-T29 grava a composição inteira; confirmar se preserva esses IDs entre revisões), do comando idempotente “Neste e nos próximos” com revisão esperada e do rascunho de execução versionado, com a composição do dia. A tela de treino atual mostra uma prescrição por exercício; ler e editar séries individuais no executor é uma tarefa à parte, segundo o andamento de 15/12/2026. A substituição depende do catálogo mapeado ao executor.

**Limitações do wireframe.** It still asks for the scope of each change; since 2026-12-30 the app asks once, when "Editar" is saved. Tudo é simulado no navegador: não há servidor, revisão concorrente, falha de rede nem reenvio. Qualquer treino salvo pode iniciar; não há programa principal nem agenda. A reordenação de exercícios e séries usa o vizinho da execução ou pede a posição no programa quando ele falta. Avaliação, notas, “Anterior”, histórico por exercício, campos por lado e drop set não são simulados.

## Pontos a resolver no primeiro incremento

Confirmar o mapeamento de variantes importadas com metadados incompletos, quais formatos de dose o editor pode criar e quais deve abrir em consulta preservando seus dados. Conferir a disponibilidade de componentes Mira no pacote usado pelo build. Validar a escolha de recibo idempotente para comandos que alteram apenas metadados ou ordem. Essas verificações mudam detalhes do código e não reabrem as regras aprovadas de Planos e Calendário.

## Andamento da implementação

Em 17/11/2026 foi iniciada a base de persistência. O arquivo prisma/models/workout-plans.prisma adiciona plano, treino ordenado, versões de prescrição, blocos, exercícios, séries, etapas e grupos de equipamentos. A migration 20261117010000_workout_plan_prescriptions é aditiva e foi gerada por comparação entre schemas, sem aplicação ao banco em uso. Revisões de treino são identificadas por número crescente. A leitura da revisão vigente, publicação concorrente e preservação imutável dependem dos próximos casos de uso.

O domínio workout-prescription valida medidas por chave, unidade, carga decimal opcional, obrigatoriedade dos lados, identidade das etapas e descanso. Cinco testes passaram, assim como validação do schema e tipos TypeScript. O teste de migração em PostgreSQL vazio, seed, mapeamento das variantes e reserva de execução continuam pendentes. A verificação estrutural aponta um arquivo solar.png preexistente na pasta do componente kaizen-logo. As mutações permanecem nas próximas etapas.

On 2026-12-04, KZ-E06-T28 added the Planos pages. /plans lists every imported plan version with the active one first. /plans/[planId] shows a version read-only, main workouts first and then warm-ups, because the plan order of workouts is not stored. Each workout opens /plans/[planId]/[sessionId], and "Iniciar treino" on a main workout of the active plan opens today's unfinished occurrence, or adds it to today at the nearest quarter hour with the chosen warm-up and starts the executor. The pages offer no action that changes a plan, so they do not block the editor. Creating, editing, and activating plans remain for KZ-E06-T29 and later tasks.

On 2026-12-15, KZ-E06-T29 made plans editable in the tables the app already reads, by owner decision, instead of the 2026-11-17 tables, which no code read or wrote. Migration `20261215010000_editable_training_plans` drops those tables (it stops if any holds data; rolling back is running the 2026-11-17 migration again) and adds three tables. `training_plan` gives a plan of a workspace its current composition and revision. `training_set_prescription` stores the type, dose range, target load, and rest of each set. `training_plan_save_receipt` returns the first result when a save is repeated with the same key. A save locks the workspace row, compares the expected revision, and writes the whole composition in one transaction. A composition the app wrote that no workout references is replaced in the same row, so its address stays and nothing earlier is stored. An imported composition, or one a workout references, stays as it was, and the save creates a new one; the older address opens the current composition. Imported compositions are never changed or deleted, and an imported exercise item reads as equal sets of its single prescription. The exercises are the reviewed exercise definitions the workout screen already uses; the catalog of variants and equipment groups remain for a later task. Editing the active plan is refused until the execution reservation exists. The editor, the card menus, per-set reading in the workout screen, and removing the JSON sources are separate tasks.

## Revisão visual de Programas, Treinos e seleção de exercícios

Handoff para o Claude via Fradelli. Correções pendentes da revisão do usuário na prévia local. Usar a lista de Programas como referência visual. Antes de alterar o código, seguir `reuse-components` e conferir as telas existentes, o design system e as regras de UX, UI e acessibilidade. Preservar o trabalho local. Sem commit, push ou alterações no banco real.

### Correções solicitadas

- **Navegação.** Usar um único botão de voltar, com a seta e o fundo roxo padrão do site. Manter o nome acessível sem texto visível ao lado. No treino, voltar ao programa. No programa, voltar à lista. Eliminar a dupla navegação “Programas” e “Voltar ao programa”. Preservar as edições ao retornar do treino.
- **Títulos.** Tanto no programa quanto no treino, mostrar somente o título com o lápis ao lado, como no card da lista. Remover os rótulos visíveis “Nome do programa” e “Nome do treino”, a borda branca e o campo permanente em largura total. Ao editar, selecionar o título, confirmar com Enter ou ao sair e cancelar com Esc. Manter o foco visível para navegação por teclado.
- **Consistência visual.** Comparar tipografia, tamanhos, pesos, margens, espaçamentos, cores e hierarquia de ações com as telas existentes. Conferir também o estado vazio e “Adicionar treino”. Reutilizar os componentes e variantes do produto.
- **Adicionar exercícios.** Corrigir o fundo cinza e a aparência destoante do seletor. Usar os mesmos tokens de fundo e superfície, busca, botões, abas, tipografia e alinhamento do Kaizen. Conferir largura e respiros no desktop e no celular, inclusive durante o carregamento. Preservar a tela dedicada sem menu lateral, a busca, os dois filtros separados por equipamento e grupo muscular, os painéis inferiores e a seleção em ordem.

### Dúvidas e sugestões ainda sem decisão

- **Ambiente.** O usuário não entendeu o rótulo nem a opção “Nenhum”. O recurso salva equipamentos disponíveis em um local, como casa ou academia. Avaliar mover a gestão dessas listas para o filtro de equipamentos com “Salvar seleção” e explicar quando não há restrição. Essa mudança de localização é uma sugestão. Preservar as seleções salvas.
- **Recentes e Frequentes.** O usuário perguntou pela diferença. Hoje a ordem considera a última inclusão e a quantidade de inclusões no treino, respectivamente, mesmo antes de executar. Não houve pedido de remoção, unificação ou mudança do critério. Avaliar se os nomes deixam a distinção clara.

### Referências e verificação

- Conferir `src/components/shared/back-button/back-button.tsx`, `src/components/shared/editable-text/editable-text.tsx` e `src/components/shared/plan-list/`. Revisar `program-editor`, `workout-exercises` e `exercise-picker` em `src/features/training/ui/components/`.
- Comparar antes e depois no celular e desktop. Testar lista → programa → treino → seletor → retorno, renomeação, teclado, toque, cancelamento e seleção com filtros combinados. Manter a criação direta no card, o principal no topo, o novo programa em segundo, o arraste e o menu de ações. Conferir o seletor também durante a execução e preservar a escolha de escopo das alterações.

### Auditoria de reutilização — 30/12/2026

Telas irmãs: lista de programas (`src/components/shared/plan-list/`), página anterior do programa (`training-plan-view`), tela do treino (`training-plan-workout`) e editor de programa alimentar (`nutrition-plan-editor`). As bordas brancas vinham de campos HTML sem o token de borda. O fundo cinza do seletor vinha da superfície padrão de `DialogContent`.

| Elemento | Componente existente | Decisão | Motivo |
| --- | --- | --- | --- |
| Voltar | `BackButton` | reutilizado | Um por tela. Sem `href`, o mesmo botão fecha o seletor, que não tem endereço próprio. |
| Título do programa e do treino | `EditableText` em `PageHeader` | reutilizado | Mesmo lápis, Enter, Esc e seleção do card da lista. |
| Treinos do programa | `LinkCard`, `Marker`, `MoreActionsMenu` | reutilizado | O card abre o treino por `?workout=`, então voltar do navegador também retorna ao programa. |
| Seção, estado vazio, avisos | `SectionHeader`, `PageState`, `ActionMessage`, `Alert` | reutilizado | Mesmo uso da página anterior e do editor alimentar. |
| Tela do treino | Tela de treino existente, com `WorkoutTotals`, `WorkoutMuscleAtlas` e o cartão de exercício | reutilizado | Criar, editar e executar usam a mesma tela. Título no topo e totais abaixo, por pedido do dono. |
| Exercício e séries | `Card`, `TrainingSetHead`, `TrainingSetRow`, `TrainingExerciseReference` | extraído do executor | A mesma linha de série serve ao treino em andamento e ao executor anterior. |
| Anterior, adicionar série e nota | `TrainingSetPrevious`, `TrainingSetAdd`, `TrainingExerciseComment` | extraído do executor | A execução com programa editável não pode perder o que a tela já tinha. |
| Duplicar com outro exercício | `MoreActionsMenu` e o seletor em escolha única | reutilizado | A cópia entra logo após o original. Na execução, usa a mesma pergunta de alcance. |
| Escolha curta | `Select` do design system, em `SelectField` | novo, compartilhado | `NativeSelect` abre a lista do navegador, fora do design system. |
| Escolha longa | `Combobox` do design system, em `SearchSelect` | novo, compartilhado | 41 músculos pedem busca e grupos. Nenhuma tela tinha esse caso. |
| Filtro de equipamentos | Painel inferior já existente, com categorias e busca | estendido | 179 itens em uma lista só. O catálogo não tem categoria, então o mapa fica em `catalog-equipment-groups.ts`, com teste contra o catálogo. |
| Arrastar | `@dnd-kit/react`, já usado na agenda | reutilizado, em `SortableRow` | O arraste anterior não funcionava por toque em exercícios e séries. A alça aceita toque, mouse e Alt+↑/↓. |
| Alcance da mudança no executor | `ConfirmDialog` | reutilizado | A pergunta ficava no fim da página, sem receber foco. |
| Busca, listas, linhas e carregamento do seletor | `InputGroup`, `Button` com o tom geral, `Item`, `ItemSkeleton`, `PageState` | reutilizado | Mesma busca e mesmo seletor de seção da lista de programas. |
| Painel inferior dos filtros | `Dialog` posicionado embaixo | mantido | `Sheet` do pacote usa `<dialog>` nativo. Dentro do seletor, disputaria foco e Esc com o `Dialog` externo e não fecha ao tocar fora. |

Diferenças em relação às telas irmãs: “Salvar programa” fica na linha do voltar, onde a tela do treino já põe suas ações, porque o editor guarda uma cópia de trabalho. Sair com alterações pede confirmação, como no editor alimentar, e o rascunho permanece no navegador.

### Recomendações que aguardam decisão

- **Ambiente.** Mover para dentro do painel “Equipamentos”: “Minhas listas” no topo, com “Casa” e “Academia”, e “Salvar seleção” depois de marcar equipamentos. Sem lista escolhida, o painel mostra “Todos os equipamentos”, o que elimina “Nenhum”. Uma lista exige todos os equipamentos obrigatórios do exercício, enquanto o filtro comum aceita qualquer um deles; o texto do painel precisa dizer isso. As listas salvas continuam válidas.
- **Recentes e Frequentes.** Manter os dois critérios e renomear para “Últimos usados” e “Mais usados”. Unir as listas esconderia exercícios habituais que não entraram nos últimos treinos.

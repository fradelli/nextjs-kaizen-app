# Mapa de navegação do Kaizen

[Execução do treino estruturado — revisão visual](execucao.md) · [Guia vigente](guia-de-estilo.md) · [Adoção](componentes-shadcn.md)

O [Meu Dia](meu-dia.md) e o tratamento visual da execução têm referência aprovada. Consulte as [medidas comuns](medidas.md) e o [plano de implementação por etapas](../../plans/agenda/MEU-DIA-IMPLEMENTACAO.md). As etapas seguintes indicam escopo para detalhamento, não rotas entregues; veja **Rotas do P0** na [arquitetura](../../architecture/TARGET-ARCHITECTURE.md).

| Etapa | Tela de entrada | Subtelas e retorno |
| --- | --- | --- |
| 1 | Meu Dia | Calendário, adicionar item, opções da ocorrência, registrar esporte e resumo. Fechar devolve à mesma data e posição. |
| 2 | Treino estruturado | Prévia → iniciar → execução → finalizar → agenda. Adicionar exercício abre catálogo e configuração. Sair durante a execução permite retomar pelo card inferior. |
| 3 | Planos | Treino ou alimentação → lista → detalhe do plano. Para treino, abrir treinos do plano e programação semanal. Mostrar estrela no padrão. |
| 4 | Editor de treino dentro do plano | Escolher exercícios no catálogo → configurar e ordenar na própria tela → salvar → detalhe do plano. Compartilhar a apresentação das séries com a execução. |
| 5 | Rotinas do cronograma | Lista → horários e recorrência → exceções. Distinguir a edição de uma data da edição da rotina. |
| 6 | Histórico e alimentação | Resultado de uma sessão → corrigir → rever a mesma sessão. Detalhes das refeições e do plano alimentar precisam de especificação própria. Editor de planos alimentares: [planos-alimentares.md](planos-alimentares.md). Alimentação do dia: [alimentacao-do-dia.md](alimentacao-do-dia.md). |

The [training page](treino.md) lists the workouts of the active plan and opens each one; changing the active plan stays in Plans.

A primeira revisão acompanha uma pessoa que abre Meu Dia, inicia um treino, consulta a agenda, retoma e finaliza. A segunda acompanha a criação de um treino dentro do plano até sua primeira aparição na agenda.

Cada documento de tela registra entradas, ações, subtelas, destino ao voltar, estados, persistência e critérios de aceite. Quando duas telas usam o mesmo seletor, cada documento descreve o comportamento ao confirmar ou cancelar no seu contexto.

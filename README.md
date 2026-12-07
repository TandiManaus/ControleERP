# ControleERP

Sistema de gestão para escolas de tênis: cadastros, matrículas, financeiro e acompanhamento pedagógico, numa única página HTML.

## Funcionalidades

**Painel:** contratos ativos, planos de aula pendentes, cobranças atrasadas, eventos, aniversariantes, inadimplentes e a grade semanal das turmas com ocupação.

**Quadras:** cada local (módulo) tem suas quadras, com o piso; cada turma é ligada a uma quadra, e o sistema recusa duas turmas na mesma quadra, no mesmo dia e horário. O painel mostra, para o dia escolhido, as turmas de cada quadra por horário (nível, professor ou substituto, alunos, aula cancelada, feriado) e a grade semanal de cada quadra com as horas ocupadas. Turmas sem quadra aparecem no fim, para definir ali mesmo. Os dados de exemplo usam os locais Ponta Negra (Guga, Quadra 1 e Quadra 2, todas de saibro) e ALOF (Quadras 1 e 2 de saibro e Quadra 3 de cimento), só com turmas de tênis, e um condomínio sem quadra próprio para a turma de delivery.

**Locação avulsa de quadra:** além das aulas, as quadras podem ser alugadas. Cada quadra tem um valor por hora (em Gerenciar quadras), e o valor da reserva é calculado pelas horas, podendo ser alterado. A reserva é feita por Nova locação ou clicando num horário vazio do painel de quadras; o sistema recusa reservar uma quadra que tenha aula ou outra locação no mesmo horário (aulas canceladas e feriados liberam a quadra). Horários fixos podem ser repetidos semanalmente, e o cancelamento de uma série pergunta se vale só para a data ou também para as próximas. Painel › Locações lista as reservas do mês com total recebido e a receber, registra o pagamento (forma e data), envia a confirmação por WhatsApp e exporta CSV. As locações aparecem no painel de quadras em azul listrado. Cada quadra tem um tipo de uso: *Aulas e locação* (aluga em qualquer horário livre), *Aulas* (só aluga no horário de uma aula cancelada) ou *Só locação* (não recebe turmas). No painel, o administrador clica numa aula para cancelá-la com motivo obrigatório (os alunos ganham crédito de reposição); a aula fica tracejada como “Livre para locação” e o botão *Alugar este horário* abre a reserva já preenchida. Essas locações ficam marcadas como “aula cancelada”, e o recebido nesses horários aparece somado em Locações. No Calendário por módulo, a visão **Quadras** (padrão) mostra num só painel todas as quadras das unidades lado a lado (Ponta Negra: Guga, Quadras 1 e 2; ALOF: Quadras 1, 2 e 3), com os horários nas linhas e botões para cada dia da semana com a data; clicar num espaço vazio abre a locação já com a quadra e o horário. A visão **Semana** mostra a data de cada dia, navega entre semanas, exibe aulas canceladas e locações, e um clique no espaço vazio (inclusive em dias passados, para registrar uma locação já feita) abre a reserva com uma quadra livre já sugerida. Na janela de uma aula cancelada dá para registrar a locação ali mesmo: quadra, quem está locando, celular, valor e forma de pagamento (ou “a receber”). O cancelamento só pode ser desfeito se o horário não estiver alugado e nenhum aluno tiver usado o crédito. No banco compartilhado, professores veem as locações no painel, mas só Editores as criam e alteram.

**Indicadores (secretaria):** o mês escolhido comparado com o anterior e a evolução dos últimos 12 meses em gráficos (com os valores ao passar o mouse e em tabela): alunos ativos, novos alunos, saídas, evasão, receita recebida, ticket médio, inadimplência e presença média. Ocupação por turma e mapa de ocupação por dia e horário. Exporta CSV.

**Comercial**
- Interessados: cadastro de quem procurou a escola, com origem, modalidade, nível estimado e preferência de horário, e as etapas Novo, Experimental agendada, Experimental realizada, Lista de espera, Matriculado e Perdido (com motivo).
- Aula experimental: agendamento em aula com vaga da mesma modalidade e faixa de idade, com filtros de nível, dia e período, e mensagem de confirmação por WhatsApp. O interessado aparece na chamada; o educador marca presença e sugere o nível. A secretaria registra o resultado.
- Matrícula a partir do interessado: cria cliente e aluno com os dados já informados e abre o contrato.
- Lista de espera por turma, em ordem de chegada. Quando abre vaga, o painel avisa e o sistema prepara a mensagem para o primeiro da fila.
- Conversão: funil (interessado, experimental, comparecimento, matrícula), conversão por origem e motivos de perda.

**Cadastros**
- Unidades (várias escolas da rede, com visão consolidada e troca de unidade)
- Módulos (locais de aula), convênios (descontos), educadores
- Clientes contratantes, com ficha de alunos, contratos e cobranças
- Alunos ativos e inativos, com ficha própria (turma, presença, atraso, progressão)
- Turmas com horários, vagas e níveis; replicação para o ano seguinte com reajuste percentual de valores; calendário por módulo

**Contratos:** matrícula, rematrícula, contrato de evento e troca de turma. As cobranças são geradas automaticamente com desconto de convênio, de 2º filho e mensalidade proporcional. O texto do contrato é configurável.

**Financeiro**
- Cobranças com filtros, baixa manual, recibo, ficha de cobrança e cobrança avulsa/delivery
- Lotes de boletos com remessa em CSV
- Importação de retorno bancário (CSV simples: `nosso número;dd/mm/aaaa;valor`) com baixa automática
- Cobrança de inadimplentes: mensagem pronta (WhatsApp, e-mail ou cópia), modelo configurável por unidade e histórico de contatos por cliente
- Declaração anual de quitação de débitos (Lei 12.007/2009)
- Relatórios: faturamento, pagamentos recebidos e a receber, com exportação CSV

**Várias unidades:** cada unidade tem clientes, turmas e financeiro próprios; a tela Unidades mostra a visão consolidada da rede.

**Pedagógico:** planejamento semanal por nível, planos de aula (com pendências e modelos), objetivos, banco de atividades por fundamento, fichas de frequência (P/A/F) e avaliações por habilidade.

**Frequência e reposições**
- Chamada do dia: aulas do dia com a situação de cada chamada e a lista de chamadas atrasadas dos últimos 7 dias. Todos começam como presentes, com botão "Todos presentes" e contagem ao vivo.
- Presença (P), atraso (A), falta (F) e falta justificada (J, com o motivo).
- Reposição: falta justificada e aula cancelada geram crédito (prazo padrão de 60 dias, ajustável na unidade), agendado numa turma com vaga da mesma faixa (escolinha, juvenil, adulto ou delivery, pela configuração da turma) e do nível do aluno ou acima (mesma modalidade), com filtros de dia e período. Cada aluno tem o seu nível, ajustável no cadastro ou na lista de alunos da turma; vale o mais recente entre o cadastro e a última progressão. O aluno de reposição aparece na chamada da aula escolhida; se faltar, perde o crédito.
- Aviso de falta: quando o aluno avisa antes, a vaga dele naquela aula fica livre para reposição de outro aluno, ele ganha crédito de reposição e já aparece como J na chamada.
- Cancelar aulas (chuva, quadra interditada) por período, local e horário, gerando reposição para todos os alunos.
- Alunos faltosos: 2 faltas seguidas sem justificativa ou presença abaixo de 75% no mês. A secretaria envia mensagem pronta ao responsável (WhatsApp) e registra o contato.

**Planejamento semanal:** o educador monta um plano por nível e aplica a todas as aulas da semana de uma vez. A aula tem três partes (aquecimento, parte técnica e jogo) e um foco com fundamento principal (parte técnica) e secundário (aquecimento e jogo).
- **Ciclo de fundamentos:** a coordenação define a ordem dos fundamentos semana a semana, com um padrão por modalidade e ciclos próprios por nível. O planejamento segue o ciclo e avisa quando um fundamento ficou sem aula, sugerindo recuperá-lo como secundário. Sem ciclo, o sistema sugere o fundamento menos trabalhado.
- **Fundamentos do tênis:** forehand, backhand, saque, devolução, voleio, smash e lob, deslocamento, tática e jogo. As atividades têm nível e fundamentos, e as sugestões respeitam os dois.

**Avaliações e boletim**
- Habilidades por nível: lista do que o aluno precisa dominar em cada fundamento do nível. O sistema traz uma lista padrão para cada nível de tênis e delivery; a coordenação pode mudar a lista ou voltar ao padrão.
- Escala de 3 pontos: Iniciando, Em desenvolvimento e Consolidado. A avaliação começa pela anterior do mesmo nível, então o educador só muda o que evoluiu.
- Avaliação da turma em grade (alunos × habilidades), com um clique por célula; quem tem nível diferente da turma é avaliado individualmente.
- Pronto para subir de nível: 80% das habilidades consolidadas e nenhuma em Iniciando. Os alunos prontos aparecem numa lista, e a secretaria promove com um clique.
- Boletim para imprimir ou enviar: frequência dos últimos 90 dias, habilidades por fundamento, evolução desde a avaliação anterior, pontos fortes, o que trabalhar, próximo passo e comentário do professor. Boletins da turma de uma vez e resumo pronto para WhatsApp.
- Registros de progressão antigos (notas de 1 a 5) continuam no histórico do aluno.

**Aulas dadas e substituições**
- A chamada registra o professor da aula (o titular vem preenchido) e o motivo quando é substituição. O botão Substituto, na lista de aulas do dia, registra a troca antes da aula, e a aula aparece na chamada do substituto.
- Aulas dadas (secretaria): por mês e educador, aulas com chamada feita, substituições feitas e recebidas, canceladas, sem chamada e horas. Extrato por educador para conferência e assinatura, e CSV. O valor da hora-aula e o total a pagar aparecem só para o Proprietário e para quem ele der o perfil Administrador.

**Agenda:** calendário (feriados não contam como aula), eventos com inscritos.

## Segurança

**Perfis de acesso**, aplicados pelas regras do banco de dados no servidor, não só pela tela. O perfil segue o nível de compartilhamento no claude.ai:

| Compartilhamento | Perfil | Pode ver | Pode alterar |
|---|---|---|---|
| Proprietário | Proprietário | Tudo, inclusive valores de hora-aula e de pagamento dos professores | Tudo, inclusive perfis e valores de hora-aula |
| Editor | Administrador (definido pelo proprietário) | Tudo, inclusive valores de hora-aula e de pagamento | Tudo, inclusive valores de hora-aula; menos perfis e usuários |
| Editor | Secretaria e financeiro (padrão) | Tudo, menos valores de hora-aula e de pagamento | Tudo, menos esses valores |
| Colaborador | Educador | Turmas, alunos, contratos, agenda, pedagógico | Planos de aula, frequência, progressões |
| Leitor / Comentarista | Leitura | Nada dos dados da escola | Nada |

Clientes (CPF, endereço), cobranças, lotes, retornos, convênios e relatórios ficam inacessíveis para educadores.

**Usuários e acessos (Segurança › Usuários e acessos, só o proprietário):** cadastro de quem vai usar o sistema: nome, e-mail, perfil (Administrador, Secretaria ou Educador), situação (Ativo ou Bloqueado) e observações; para professores, o professor vinculado e a opção de ver só as próprias turmas (e as que substituiu nos últimos 30 dias). A tela explica o passo a passo (cadastrar aqui, convidar pelo Compartilhar do claude.ai como Editor ou Colaborador) e mostra a tabela do que cada perfil pode fazer. No primeiro acesso, a conta é vinculada ao cadastro pelo nome; se o nome for diferente, o vínculo é feito em “Acessos sem cadastro”. Os cadastros ficam numa coleção que só o proprietário lê e grava; o perfil, o professor vinculado e o bloqueio são gravados por pessoa numa coleção que só o proprietário grava e cada um lê apenas o seu. Os valores de hora-aula ficam numa coleção só do proprietário; o app grava uma cópia individual para cada Administrador, que o servidor entrega apenas a ele, e apaga a cópia quando o perfil muda. O Administrador também altera os valores: a alteração vai para a cópia dele (que só ele e o proprietário leem) e o app do proprietário aplica no cadastro e repassa aos demais Administradores quando é aberto. O servidor não aceita uma coleção com leitura mais restrita que a gravação, por isso a Secretaria nunca recebe permissão sobre o cadastro de valores. O bloqueio, a restrição às próprias turmas e o perfil Educador dado a um Editor valem dentro do aplicativo: o limite garantido pelo servidor vem do nível de compartilhamento, por isso para tirar o acesso de vez é preciso remover a pessoa no Compartilhar.

**Auditoria:** cada registro guarda quem fez a última alteração e quando; a tela Auditoria mostra, dia a dia, quem criou, alterou ou excluiu registros.

**Integridade:** registros com vínculos não podem ser excluídos (cobrança paga ou em lote, cliente com alunos, aluno com contrato, turma com contratos etc.). Cancelar ou rescindir um contrato cancela as cobranças em aberto. CPF é validado e não pode se repetir na mesma unidade.

**LGPD:** encarregado de dados na Unidade; termo de consentimento e de uso de imagem por aluno (impressão individual ou de todos os pendentes), registro da assinatura com histórico, e lista de pendências. A chamada marca quem não autorizou o uso de imagem. Na ficha do cliente: cópia dos dados (JSON), relatório para imprimir e anonimização (só sem contrato ativo e sem cobrança em aberto; contratos e cobranças ficam guardados sem identificação). O texto do termo é um modelo para revisão jurídica.

**Backup:** a tela Backup baixa todas as unidades num arquivo `.json` e restaura a partir dele, com validação do arquivo. O painel avisa quando o último backup tem mais de 7 dias. O arquivo contém dados pessoais (LGPD): guarde-o em local seguro.

## Como usar

Abra `index.html` no navegador. Fora do Claude, os dados ficam no `localStorage` do navegador (modo local). Publicado como artefato no claude.ai, usa o banco de dados compartilhado do artefato, e todos com acesso de Colaborador veem os mesmos dados.

Na primeira abertura, escolha **Carregar dados de exemplo** (escola fictícia) ou **Cadastrar unidade** para começar do zero. Para trocar dados de exemplo antigos pela versão atual, o Proprietário usa **Backup › Apagar tudo e recarregar exemplo** (pede para digitar APAGAR; o histórico de auditoria e os perfis são mantidos).

## Testes automatizados

Os testes abrem o sistema num navegador (Playwright) e conferem todas as telas e os fluxos principais: matrícula, baixa, mensalidade proporcional, bloqueio de exclusões, CPF, cancelamento de contrato, auditoria, backup, cobrança de inadimplentes, reajuste e o perfil de educador. Eles rodam no GitHub a cada alteração (aba Actions).

Para rodar no seu computador:

```bash
npm install
npx playwright install chromium
npm test
```

## Limitações

- Sem integração com banco ou gateway de pagamento: não gera código de barras nem registra boletos; remessa e retorno usam CSV simples, não CNAB.
- Não envia e-mails nem emite nota fiscal.
- Não guarda chaves de API.

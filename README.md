# ControleERP

Sistema de gestão para escolas esportivas (tênis e beach tennis): cadastros, matrículas, financeiro e acompanhamento pedagógico, numa única página HTML.

## Funcionalidades

**Painel:** contratos ativos, planos de aula pendentes, cobranças atrasadas, eventos, aniversariantes, inadimplentes e a grade semanal das turmas com ocupação.

**Cadastros**
- Unidades (várias escolas da rede, com visão consolidada e troca de unidade)
- Módulos (locais de aula), convênios (descontos), educadores
- Clientes contratantes, com ficha de alunos, contratos e cobranças
- Alunos ativos e inativos, com ficha própria (turma, presença, atraso, progressão)
- Turmas com horários, vagas e níveis; replicação para o ano seguinte; calendário por módulo

**Contratos:** matrícula, rematrícula, contrato de evento e troca de turma. As cobranças são geradas automaticamente com desconto de convênio, de 2º filho e mensalidade proporcional. O texto do contrato é configurável.

**Financeiro**
- Cobranças com filtros, baixa manual, recibo, ficha de cobrança e cobrança avulsa/delivery
- Lotes de boletos com remessa em CSV
- Importação de retorno bancário (CSV simples: `nosso número;dd/mm/aaaa;valor`) com baixa automática
- Declaração anual de quitação de débitos (Lei 12.007/2009)
- Relatórios: faturamento, pagamentos recebidos e a receber, com exportação CSV

**Pedagógico:** planos de aula (com pendências e modelos), objetivos, banco de atividades, fichas de frequência (P/A/F) e registros de progressão.

**Agenda:** calendário (feriados não contam como aula), eventos com inscritos.

## Como usar

Abra `index.html` no navegador. Fora do Claude, os dados ficam no `localStorage` do navegador (modo local). Publicado como artefato no claude.ai, usa o banco de dados compartilhado do artefato, e todos com acesso de Colaborador veem os mesmos dados.

Na primeira abertura, escolha **Carregar dados de exemplo** (escola fictícia) ou **Cadastrar unidade** para começar do zero.

## Limitações

- Sem integração com banco ou gateway de pagamento: não gera código de barras nem registra boletos; remessa e retorno usam CSV simples, não CNAB.
- Não envia e-mails nem emite nota fiscal.
- Não guarda chaves de API.

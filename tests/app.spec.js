const { test, expect } = require('@playwright/test');
const { URL, abrirComExemplo, ir, aviso, dados, bancoEducador, bancoGestao } = require('./helpers');

const TELAS = ['painel','quadras','locacoes','indicadores','aulas-dadas','lgpd','interessados','experimentais','espera','conversao','semana','ciclo','unidade','modulos','convenios','clientes','clientes-emails','alunos','alunos-inativos','educadores','turmas','turmas-replicar','calmod','cobrancas','lotes','retornos','quitacao','rel-faturamento','rel-recebidos','rel-areceber','planos','planos-modelos','frequencia','freq-turmas','reposicoes','faltosos','progressoes','habilidades','atividades','objetivos','calendario','eventos','auditoria','backup','ajuda'];

test('todas as telas abrem sem erro e sem rolagem lateral', async ({ page }) => {
  const erros = await abrirComExemplo(page);
  for (const t of TELAS) {
    await ir(page, t);
    await expect(page.locator('#main h1').first(), t).toBeVisible();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  for (const t of ['painel', 'cobrancas', 'turmas', 'rel-faturamento']) {
    await ir(page, t);
    const sobra = await page.evaluate(() => document.querySelector('#main').scrollWidth - document.querySelector('#main').clientWidth);
    expect(sobra, t).toBeLessThanOrEqual(2);
  }
  expect(erros).toEqual([]);
});

test('matrícula gera cobranças e baixa manual quita', async ({ page }) => {
  await abrirComExemplo(page);
  await ir(page, 'clientes');
  await page.click('tbody tr.ck');
  await page.click('[data-a=newCon][data-al]');
  await page.selectOption('#f_turma', { index: 3 });
  await page.dispatchEvent('#f_turma', 'change');
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('cobranças geradas');

  await ir(page, 'cobrancas');
  await page.selectOption('#fl_cobrancas_sit', 'Atrasado');
  await page.click('tbody [data-a=baixa] >> nth=0');
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('Baixa registrada: Pago');
});

test('mensalidade proporcional no meio do mês', async ({ page }) => {
  await abrirComExemplo(page);
  await ir(page, 'alunos-inativos');
  await page.click('[data-a=remat] >> nth=0');
  await page.selectOption('#f_turma', { index: 4 });
  await page.dispatchEvent('#f_turma', 'change');
  const dia = new Date().getDate();
  expect(await page.isChecked('#f_prorata')).toBe(dia > 1);
});

test('exclusões com vínculos são bloqueadas e CPF é validado', async ({ page }) => {
  await abrirComExemplo(page);
  await ir(page, 'cobrancas');
  await page.selectOption('#fl_cobrancas_sit', 'Pago');
  await page.click('tbody [data-a=edit] >> nth=0');
  await page.click('[data-del]');
  await expect(aviso(page)).toContainText('não pode ser excluída');
  await page.click('[data-x]');

  await ir(page, 'clientes');
  await page.click('tbody [data-a=edit] >> nth=0');
  await page.click('[data-del]');
  await expect(aviso(page)).toContainText('não pode ser excluído');
  await page.fill('#f_cpf', '123.456.789-00');
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('CPF inválido');
});

test('cancelar contrato cancela cobranças em aberto e fica na auditoria', async ({ page }) => {
  await abrirComExemplo(page);
  await dados(page);
  const k = await page.evaluate(() => { const j = JSON.parse(localStorage.getItem('controleerp-v1')); return j.contratos.find(k => k.situacao === 'Assinado' && k.tipo !== 'Evento' && j.cobrancas.some(c => c.contrato === k.id && c.situacao === 'Em aberto')); });
  await ir(page, 'cliente-' + k.cliente);
  await page.click(`[data-a=conEdit][data-id="${k.id}"]`);
  await page.selectOption('#f_situacao', 'Cancelado');
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('canceladas');
  await ir(page, 'auditoria');
  await expect(page.locator('#main tbody')).toContainText('Cancelou');
});

test('backup: recusa arquivo inválido e restaura um válido', async ({ page }) => {
  await abrirComExemplo(page);
  const j = await dados(page); delete j.log;
  j.clientes[0].nome = 'Cliente Restaurado';
  const arq = (name, txt) => ({ name, mimeType: 'application/json', buffer: Buffer.from(txt) });
  const bom = arq('bk.json', JSON.stringify({ app: 'ControleERP', versao: 1, gerado: Date.now(), dados: j }));
  const ruim = arq('ruim.json', '{"app":"outro"}');
  await ir(page, 'backup');
  await page.setInputFiles('#bkFile', ruim);
  await expect(page.locator('.note.warn')).toContainText('não é um backup');
  await page.setInputFiles('#bkFile', bom);
  await page.click('[data-a=bkRestore]');
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('Backup restaurado');
  expect((await dados(page)).clientes.some(c => c.nome === 'Cliente Restaurado')).toBe(true);
});

test('cobrança de inadimplente monta mensagem e registra contato', async ({ page }) => {
  await abrirComExemplo(page);
  await page.click('[data-a=cobrar] >> nth=0');
  await expect(page.locator('#cbMsg')).toContainText('cobrança(s) em aberto');
  await expect(page.locator('#cbWa')).toHaveAttribute('href', /^https:\/\/wa\.me\/55\d{10,11}\?text=/);
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('Contato registrado');
  await expect(page.locator('#main')).toContainText('WhatsApp');
});

test('replicar turmas com reajuste', async ({ page }) => {
  await abrirComExemplo(page);
  await ir(page, 'turmas-replicar');
  await page.fill('#repPct', '10');
  await page.dispatchEvent('#repPct', 'change');
  await page.click('[data-a=repAll]');
  await page.click('[data-a=repRun]');
  await expect(aviso(page)).toContainText('reajuste de 10%');
  const ts = (await dados(page)).turmas;
  const a = ts.find(t => / 01 /.test(t.nome) && t.ano === new Date().getFullYear());
  const b = ts.find(t => t.nome === a.nome.replace(/^\d{4}/, String(a.ano + 1)));
  expect(b.valor).toBe(Math.round(a.valor * 1.1));
});

test('perfil educador: sem financeiro e só grava o pedagógico', async ({ browser }) => {
  const adm = await browser.newPage();
  await abrirComExemplo(adm);
  const store = await dados(adm);
  await adm.close();

  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(bancoEducador(store), { store });
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(e.message));
  await page.goto(URL);
  await expect(page.locator('#main h1')).toContainText('aulas');
  const menu = await page.locator('#nav a').allTextContents();
  for (const proibido of ['Interessados', 'Lista de espera', 'Cobranças', 'Clientes', 'Relatórios', 'Backup', 'Auditoria', 'Unidades']) expect(menu.join('|')).not.toContain(proibido);
  await ir(page, 'cobrancas');
  await expect(page.locator('#main')).toContainText('restrita');
  await ir(page, 'turmas');
  await expect(page.locator('#main [data-a=edit]')).toHaveCount(0);
  await ir(page, 'freq-turmas');
  await page.click('[data-a=frNova][data-t] >> nth=0');
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('Chamada salva');
  await ir(page, 'faltosos');
  await expect(page.locator('#main')).toContainText('restrita');
  expect(await page.evaluate(() => window.__negados)).toEqual([]);
  expect(erros).toEqual([]);
  await ctx.close();
});

test('planejamento semanal: sugere foco e atividades e grava em todas as aulas do nível', async ({ page }) => {
  const erros = await abrirComExemplo(page);
  await ir(page, 'semana');
  await page.click('[data-a=semAbrir].pri >> nth=0');
  // foco sugerido = fundamentos com menos aulas nas últimas 8 semanas
  // foco vem do ciclo da coordenação: um principal e um secundário
  const pri = page.locator('[aria-label="Fundamento principal"] .on');
  await expect(pri).toHaveCount(1);
  await expect(pri).toContainText('ciclo');
  await expect(page.locator('[aria-label="Fundamento secundário"] .on')).toHaveCount(1);
  // cada parte da aula vem preenchida
  await expect(page.locator('.fase')).toHaveCount(3);
  for (const fase of ['Aquecimento', 'Parte técnica', 'Jogo']) {
    await expect(page.locator('.fase', { hasText: fase }).locator('.atv').first()).toBeVisible();
  }
  // busca no banco de atividades e adiciona
  await page.fill('#semQ', 'lob');
  await page.click('#semRes [data-a=semAdd] >> nth=0');
  const n = await page.locator('[data-a=semAula]:checked').count();
  await page.click('[data-a=semSalvar]');
  if (await page.locator('dialog[open]').count()) await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('Plano salvo em ' + n);
  const planos = (await dados(page)).planos.filter(p => p.fases && p.foco && p.atividades.length >= 3);
  expect(planos.length).toBeGreaterThanOrEqual(n);
  expect(planos.every(p => p.principal === p.foco[0])).toBe(true);
  expect(erros).toEqual([]);
});

test('ciclo próprio do nível passa a valer no planejamento', async ({ page }) => {
  await abrirComExemplo(page);
  await ir(page, 'ciclo');
  await page.selectOption('#ciK', '3. Tênis - Laranja');
  await expect(page.locator('#main')).toContainText('segue o padrão do tênis');
  await page.selectOption('[data-ci=n]', '4');
  await page.click('[data-a=ciAuto]');
  await page.click('[data-a=ciSave]');
  await expect(aviso(page)).toContainText('Ciclo salvo');
  await ir(page, 'semana');
  await expect(page.locator('.semg section', { hasText: 'Laranja' })).toContainText('Ciclo do nível');
});

test('chamada com falta justificada gera reposição que pode ser agendada', async ({ page }) => {
  const erros = await abrirComExemplo(page);
  const tid = (await dados(page)).contratos.find(k => k.situacao === 'Assinado' && k.turma).turma;
  await ir(page, 'freq-turmas');
  await page.click(`[data-a=frNova][data-t="${tid}"]`);
  await expect(page.locator('#frSum')).toContainText('0 faltas');
  await expect(page.locator('#frMotW')).toBeHidden();
  await page.locator('#frList .frrow').first().locator('label.J').click();
  await page.locator('#frList .jus').first().fill('Atestado médico');
  await expect(page.locator('#frSum')).toContainText('1 justificadas');
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('Chamada salva');

  await ir(page, 'reposicoes');
  const n = await page.locator('[data-a=repAgendar]').count();
  expect(n).toBeGreaterThan(0);
  let agendou = false;
  for (let i = 0; i < n && !agendou; i++) {
    await page.locator('[data-a=repAgendar]').nth(i).click();
    if (await page.locator('#mf [name=op]:checked').count()) {
      await page.click('#mf button.pri');
      await expect(aviso(page)).toContainText('Reposição agendada');
      agendou = true;
    } else await page.click('[data-x]');
  }
  expect(agendou).toBe(true);
  const f = (await dados(page)).frequencias.find(x => x.rep && Object.keys(x.rep).length);
  // o aluno de reposição aparece na chamada da aula escolhida, sem a opção J
  await ir(page, 'frequencia');
  await page.fill('[data-set="fr.d"]', f.data);
  await page.dispatchEvent('[data-set="fr.d"]', 'change');
  await page.click(`[data-a=frNova][data-t="${f.turma}"]`);
  const conv = page.locator('#frList .frrow', { hasText: 'reposição' });
  await expect(conv).toHaveCount(1);
  await expect(conv.locator('label.J')).toHaveCount(0);
  expect(erros).toEqual([]);
});

test('cancelar aulas por chuva gera reposição para todos', async ({ page }) => {
  await abrirComExemplo(page);
  await ir(page, 'frequencia');
  await page.click('[data-a=frCancelar]');
  const amanha = await page.evaluate(() => { const d = new Date(); d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10); });
  await page.fill('#mf [name=a]', amanha);
  await page.fill('#mf [name=b]', amanha);
  await page.dispatchEvent('#mf [name=b]', 'change');
  await page.fill('#mf [name=motivo]', 'Chuva');
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('créditos de reposição gerados');
  const canc = (await dados(page)).frequencias.filter(f => f.semAula && f.data === amanha);
  expect(canc.length).toBeGreaterThan(0);
  await ir(page, 'reposicoes');
  await expect(page.locator('#main tbody')).toContainText('Aula cancelada (Chuva)');
});

test('alunos faltosos: contato registrado tira o aluno da lista', async ({ page }) => {
  await abrirComExemplo(page);
  await ir(page, 'faltosos');
  const antes = await page.locator('[data-a=faltaContato]').count();
  expect(antes).toBeGreaterThan(0);
  await page.locator('[data-a=faltaContato]').first().click();
  await expect(page.locator('#flWa')).toHaveAttribute('href', /^https:\/\/wa\.me\/55\d{10,11}\?text=/);
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('Contato registrado');
  await expect(page.locator('[data-a=faltaContato]')).toHaveCount(antes - 1);
});

test('reposição oferece turmas do nível do aluno ou acima, com filtros', async ({ page }) => {
  await abrirComExemplo(page);
  // nível do aluno ajustado na lista da turma
  await ir(page, 'turmas');
  await page.locator('[data-a=verTurma]').nth(3).click();
  await page.locator('.nivSel').first().selectOption('4. Tênis - Verde');
  await expect(aviso(page)).toContainText('nível Tênis - Verde');
  await page.click('[data-x]');
  const db = await dados(page);
  expect(db.alunos.some(a => a.nivel === '4. Tênis - Verde' && a.nivelEm)).toBe(true);

  await ir(page, 'reposicoes');
  await page.locator('[data-a=repAgendar]').first().click();
  await page.selectOption('#raNiv', 'mesmo');
  const mesmo = await page.locator('#raTab tbody tr').count();
  await page.selectOption('#raNiv', 'acima');
  const acima = await page.locator('#raTab tbody tr').count();
  expect(acima).toBeGreaterThanOrEqual(mesmo);
  // nenhuma turma de nível abaixo nem de outra modalidade
  const niveis = await page.$$eval('#raTab tbody tr td:nth-child(5)', t => t.map(x => x.textContent));
  for (const n of niveis) expect(n).not.toMatch(/Laranja|Vermelh/);
  // só turmas da mesma faixa (configuração) da turma do aluno
  await expect(page.locator('#mf p.small').first()).toContainText('Faixa:');
  const faixa = (await page.locator('#mf p.small').first().textContent()).match(/Faixa: (\w+)/)[1];
  const turmas = await page.$$eval('#raTab tbody tr td:nth-child(4)', t => t.map(x => x.textContent));
  const db2 = await dados(page);
  for (const nomeT of turmas) {
    const t = db2.turmas.find(x => x.nome.endsWith(nomeT));
    expect(t.config).toContain(faixa === 'Escolinha' ? 'Escolinha' : faixa);
  }
  await page.selectOption('#raPer', 'Noite');
  const horas = await page.$$eval('#raTab tbody tr td:nth-child(3)', t => t.map(x => x.textContent));
  for (const h of horas) expect(h >= '18:00').toBe(true);
});

test('aviso de falta libera a vaga para reposição e gera crédito', async ({ page }) => {
  const erros = await abrirComExemplo(page);
  const db = await dados(page);
  const k = db.contratos.find(x => x.situacao === 'Assinado' && x.turma);
  await ir(page, 'aluno-' + k.aluno);
  await page.click('[data-a=avisoFalta]');
  const aula = await page.locator('#mf [name=aula] option').first().getAttribute('value');
  const [tid, dia] = [aula.slice(0, aula.lastIndexOf('_')), aula.slice(aula.lastIndexOf('_') + 1)];
  // vagas livres = vagas da turma − matriculados + quem avisou falta − reposições agendadas
  const vagas = async () => {
    const j = await dados(page), t = j.turmas.find(x => x.id === tid), hoje = new Date().toISOString().slice(0, 10);
    const mat = new Set(j.contratos.filter(c => c.turma === tid && c.situacao === 'Assinado' && (!c.termino || c.termino >= hoje)).map(c => c.aluno));
    const f = j.frequencias.find(x => x.id === tid + '_' + dia) || {};
    return (+t.vagas) - mat.size + Object.keys(f.aviso || {}).filter(a => mat.has(a)).length - Object.keys(f.rep || {}).length;
  };
  const antes = await vagas();
  await page.fill('#mf [name=motivo]', 'Viagem');
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('Aviso registrado');
  expect(await vagas()).toBe(antes + 1);

  await ir(page, 'reposicoes');
  await expect(page.locator('#main tbody')).toContainText('Falta avisada (Viagem)');

  // na chamada daquela aula o aluno já vem como J, com o motivo
  await ir(page, 'frequencia');
  await page.fill('[data-set="fr.d"]', dia);
  await page.dispatchEvent('[data-set="fr.d"]', 'change');
  await expect(page.locator('#main tbody')).toContainText('avisaram');
  await page.click(`[data-a=frNova][data-t="${tid}"]`);
  const row = page.locator('#frList .frrow', { hasText: 'avisou falta' });
  await expect(row.locator('input[value=J]')).toBeChecked();
  await expect(row.locator('.jus')).toHaveValue('Viagem');
  await page.click('[data-x]');

  // cancelar o aviso devolve a vaga
  await ir(page, 'reposicoes');
  await page.click('[data-a=avisoDesfazer]');
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('Aviso cancelado');
  expect(await vagas()).toBe(antes);
  expect(erros).toEqual([]);
});

test('interessado: experimental, chamada, resultado e matrícula', async ({ page }) => {
  const erros = await abrirComExemplo(page);
  await ir(page, 'interessados');
  await page.click('[data-a=new][data-c=interessados]');
  await page.fill('#f_nome', 'Lucas Teste');
  await page.fill('#f_nasc', `${new Date().getFullYear() - 12}-03-10`);
  await page.fill('#f_tel', '(11) 95555-3000');
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('Interessado salvo');

  const linha = page.locator('#main tbody tr', { hasText: 'Lucas Teste' });
  await linha.locator('[data-a=leadExp]').click();
  await expect(page.locator('#mf p.small').first()).toContainText('Faixa Juvenil');
  // só turmas de tênis da faixa juvenil
  const turmas = await page.$$eval('#exTab tbody tr td:nth-child(4)', t => t.map(x => x.textContent));
  expect(turmas.length).toBeGreaterThan(0);
  for (const t of turmas) expect(t).not.toMatch(/ADULTO|VERMELH|DELIVERY/);
  await page.click('#mf button.pri');
  await expect(page.locator('#lmWa')).toHaveAttribute('href', /^https:\/\/wa\.me\/5511955553000\?text=/);
  await page.click('[data-x]');

  const exp = (await dados(page)).interessados.find(x => x.nome === 'Lucas Teste').exp;
  await ir(page, 'frequencia');
  await page.fill('[data-set="fr.d"]', exp.data);
  await page.dispatchEvent('[data-set="fr.d"]', 'change');
  await page.click(`[data-a=frNova][data-t="${exp.turma}"]`);
  const row = page.locator('#frList .frrow', { hasText: 'Lucas Teste' });
  await expect(row).toContainText('experimental');
  await expect(row.locator('label.J')).toHaveCount(0);
  await row.locator('select').selectOption('4. Tênis - Verde');
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('Chamada salva');

  await ir(page, 'experimentais');
  await page.locator('#main tbody tr', { hasText: 'Lucas Teste' }).locator('[data-a=leadResultado]').click();
  await expect(page.locator('#mf .note')).toContainText('compareceu');
  await expect(page.locator('#mf [name=nivel]')).toHaveValue('4. Tênis - Verde');
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('Resultado salvo');

  await ir(page, 'interessados');
  await page.locator('#main tbody tr', { hasText: 'Lucas Teste' }).locator('[data-a=leadMatricular]').click();
  await page.fill('#mf [name=cnome]', 'Responsável Teste');
  await page.fill('#mf [name=ccpf]', '123.456.789-00');
  await page.fill('#mf [name=cemail]', 'resp@exemplo.com');
  await page.selectOption('#mf [name=asexo]', 'Masculino');
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('CPF inválido');
  await page.fill('#mf [name=ccpf]', '529.982.247-25');
  await page.click('#mf button.pri');
  await expect(page.locator('#mf h2')).toContainText('contrato');
  const db = await dados(page);
  const l = db.interessados.find(x => x.nome === 'Lucas Teste');
  expect(l.status).toBe('Matriculado');
  const al = db.alunos.find(a => a.id === l.aluno);
  expect(al.nivel).toBe('4. Tênis - Verde');
  expect(db.clientes.some(c => c.id === al.cliente && c.nome === 'Responsável Teste')).toBe(true);
  expect(erros).toEqual([]);
});

test('lista de espera: fila por turma e aviso de vaga aberta', async ({ page }) => {
  await abrirComExemplo(page);
  await expect(page.locator('#main')).toContainText('Vaga aberta em turma com lista de espera');
  await ir(page, 'espera');
  const lotada = page.locator('#main section', { hasText: 'Lotada' });
  await expect(lotada.locator('li')).toHaveCount(2);
  await expect(lotada.locator('li').first()).toContainText('1º');
  await expect(lotada.locator('[data-a=leadAvisar]')).toHaveCount(0);
  await page.locator('[data-a=leadAvisar]').first().click();
  await expect(page.locator('#lmMsg')).toContainText('Abriu uma vaga');
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('Contato registrado');
  await expect(page.locator('#main')).toContainText('avisado em');

  // novo interessado entra no fim da fila
  await ir(page, 'interessados');
  await page.locator('#main tbody tr', { hasText: 'Mariana Lopes' }).locator('[data-a=leadEspera]').click();
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('na fila');
  await ir(page, 'conversao');
  await expect(page.locator('#main .kpi').first()).toContainText('%');
});

test('avaliação por habilidades: avaliar, pronto para subir, promover e boletim', async ({ page }) => {
  const erros = await abrirComExemplo(page);
  await ir(page, 'progressoes');
  const prontos = page.locator('#main section.panel', { hasText: 'Prontos para subir de nível' });
  await expect(prontos).toBeVisible();
  const n0 = await prontos.locator('li').count();
  expect(n0).toBeGreaterThan(0);
  // Avalia um aluno que ainda não está pronto: tudo consolidado deixa pronto
  const linha = page.locator('#main table.stack tbody tr', { hasText: 'Faltam' }).first();
  const nomeAluno = (await linha.locator('td').first().innerText()).trim();
  await linha.locator('[data-a=pgNovo]').click();
  await expect(page.locator('#avRes')).toBeVisible();
  for (const l of await page.locator('#avList [data-hab] label:nth-child(3)').all()) await l.click();
  await expect(page.locator('#avRes')).toContainText('pronto para subir');
  await page.fill('#mf textarea', 'Excelente evolução no trimestre.');
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('pronto(a) para subir');
  await expect(prontos.locator('li')).toHaveCount(n0 + 1);
  const d = await dados(page);
  const al = d.alunos.find(a => a.nome === nomeAluno);
  const av = d.progressoes.filter(p => p.aluno === al.id && p.hab).sort((a, b) => b.data.localeCompare(a.data))[0];
  expect(av.prox).toBe(true);
  expect(Object.values(av.hab).every(v => v === 3)).toBe(true);
  // Boletim
  await page.locator('#main table.stack tbody tr', { hasText: nomeAluno }).locator('[data-a=boletim]').click();
  await expect(page.locator('#mf')).toContainText('Boletim de evolução');
  await expect(page.locator('#mf')).toContainText('Excelente evolução no trimestre.');
  await expect(page.locator('#mf')).toContainText('pronto(a) para o nível');
  await page.click('#mf [data-x]');
  // Promover
  await prontos.locator('li', { hasText: nomeAluno }).locator('[data-a=promover]').click();
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('agora é');
  const d2 = await dados(page);
  expect(d2.alunos.find(a => a.id === al.id).nivel).not.toBe(al.nivel || av.nivel);
  expect(erros).toEqual([]);
});

test('avaliação da turma em grade e lista de habilidades da escola', async ({ page }) => {
  const erros = await abrirComExemplo(page);
  await ir(page, 'progressoes');
  const turma = await page.$$eval('#pgT option', o => o.map(x => x.value).filter(Boolean)[0]);
  await page.selectOption('#pgT', turma);
  const cel = page.locator('[data-a=avCell]').first();
  await expect(cel).toBeVisible();
  const antes = await cel.innerText();
  await cel.click();
  await expect(page.locator('[data-a=avCell]').first()).not.toHaveText(antes);
  await page.click('[data-a=avSalvarTurma]');
  await expect(aviso(page)).toContainText('1 avaliação(ões) salva(s)');
  const d = await dados(page);
  expect(d.progressoes.some(p => p.hab && p.data === new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10))).toBe(true);
  // Habilidades por nível: acrescenta uma e salva
  await ir(page, 'habilidades');
  await page.selectOption('[data-set="hb.n"]', '4. Tênis - Verde');
  const n = await page.locator('[data-hb$=".h"]').count();
  await page.click('[data-a=hbAdd]');
  await expect(page.locator('[data-hb$=".h"]')).toHaveCount(n + 1);
  await page.locator('[data-hb$=".h"]').last().fill('Joga com consistência sob pressão');
  await page.locator('[data-hb$=".h"]').last().dispatchEvent('change');
  await page.click('[data-a=hbSalvar]');
  await expect(aviso(page)).toContainText('Lista de habilidades salva');
  await expect(page.locator('[data-hb$=".h"]')).toHaveCount(n + 1);
  const u = (await dados(page)).unidade[0];
  expect(u.habilidades['4. Tênis - Verde'].length).toBe(n + 1);
  await page.click('[data-a=hbPadrao]');
  await page.click('#mf button.pri');
  await expect(page.locator('[data-hb$=".h"]')).toHaveCount(n);
  expect(erros).toEqual([]);
});

test('indicadores: comparação mensal, gráficos com dica e troca de mês', async ({ page }) => {
  const erros = await abrirComExemplo(page);
  await ir(page, 'indicadores');
  await expect(page.locator('.kpis.ik .kpi')).toHaveCount(9);
  await expect(page.locator('.igrid svg.mb')).toHaveCount(8);
  const d = await dados(page);
  const hoje = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const ativos = new Set(d.contratos.filter(k => k.turma && k.tipo !== 'Evento' && ['Assinado', 'Rescindido', 'Encerrado', 'Troca de turma'].includes(k.situacao) && k.inicio <= hoje && (k.termino || '9999') >= hoje).map(k => k.aluno)).size;
  await expect(page.locator('.kpis.ik .kpi').first().locator('.big')).toHaveText(String(ativos));
  await page.locator('.igrid svg.mb .bk.on').first().hover();
  await expect(page.locator('#tip')).toContainText('Alunos ativos');
  const m = await page.inputValue('[data-set="ind.m"]');
  const ant = `${m.slice(0, 4)}-${String(+m.slice(5, 7) - 1 || 12).padStart(2, '0')}`.replace(/^(\d{4})-12$/, (_, y) => `${+y - (m.slice(5, 7) === '01' ? 1 : 0)}-12`);
  await page.fill('[data-set="ind.m"]', ant);
  await page.dispatchEvent('[data-set="ind.m"]', 'change');
  await expect(page.locator('h1')).not.toContainText('Mês em andamento');
  await expect(page.locator('#main > div p').first()).not.toContainText('Mês em andamento');
  expect(erros).toEqual([]);
});

test('substituição na chamada conta para o substituto em aulas dadas', async ({ page }) => {
  const erros = await abrirComExemplo(page);
  const d = await dados(page);
  const f = d.frequencias.filter(x => !x.semAula && !x.prof && Object.keys(x.pres || {}).length).sort((a, b) => b.data.localeCompare(a.data))[0];
  const t = d.turmas.find(x => x.id === f.turma);
  const sub = d.educadores.find(e => e.id !== t.educador);
  await ir(page, 'aulas-dadas');
  await page.fill('[data-set="ad.m"]', f.data.slice(0, 7));
  await page.dispatchEvent('[data-set="ad.m"]', 'change');
  const linha = () => page.locator('#main tbody tr', { hasText: sub.nome });
  const antes = +(await linha().locator('td').nth(1).innerText());
  // chamada já feita: troca o professor da aula
  await ir(page, 'frequencia');
  await page.fill('[data-set="fr.d"]', f.data);
  await page.dispatchEvent('[data-set="fr.d"]', 'change');
  await page.locator('#main tbody tr', { hasText: t.nome }).locator('[data-a=frNova]').click();
  await expect(page.locator('#mf select[name=prof]')).toHaveValue(t.educador);
  await page.selectOption('#mf select[name=prof]', sub.id);
  await expect(page.locator('#frSubW')).toBeVisible();
  await page.fill('#mf [name=subMot]', 'Atestado médico');
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('Chamada salva');
  await expect(page.locator('#main tbody tr', { hasText: t.nome })).toContainText('substituindo');
  const g = (await dados(page)).frequencias.find(x => x.id === f.id);
  expect(g.prof).toBe(sub.id);
  expect(Object.keys(g.pres).length).toBeGreaterThan(0);
  await ir(page, 'aulas-dadas');
  await expect(linha().locator('td').nth(1)).toHaveText(String(antes + 1));
  // valor da hora calcula o total
  const vh = linha().locator('[data-vh]');
  await vh.fill('100');
  await vh.dispatchEvent('change');
  await expect(linha().locator('td').nth(8)).toContainText(`R$ ${antes + 1}00,00`.replace(/^R\$ (\d)(\d{3}),/, 'R$ $1.$2,'));
  await linha().locator('[data-a=adExtrato]').click();
  await expect(page.locator('#mf')).toContainText('substituindo');
  expect(erros).toEqual([]);
});

test('LGPD: termo, registro de consentimento, sem foto na chamada e anonimização', async ({ page }) => {
  const erros = await abrirComExemplo(page);
  await ir(page, 'lgpd');
  const pend = page.locator('.kpi', { hasText: 'Termos pendentes' }).locator('.big');
  const n = +(await pend.innerText());
  expect(n).toBeGreaterThan(0);
  await page.locator('#main tbody tr').first().locator('[data-a=lgpdTermo]').click();
  await expect(page.locator('#mf')).toContainText('Termo de consentimento');
  await expect(page.locator('#mf')).toContainText('privacidade@exemplo.com');
  await page.click('#mf [data-x]');
  await page.locator('#main tbody tr').first().locator('[data-a=lgpdReg]').click();
  await page.check('#mf [name=dados]');
  await page.check('#mf [name=imagem][value="Não autoriza"]');
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('Registro LGPD salvo');
  await expect(pend).toHaveText(String(n - 1));
  // aluno sem autorização de imagem aparece marcado na chamada
  const d = await dados(page);
  const semImg = d.alunos.find(a => a.lgpd && a.lgpd.imagem === 'Não autoriza' && d.contratos.some(k => k.aluno === a.id && k.situacao === 'Assinado' && k.turma));
  const k = d.contratos.find(x => x.aluno === semImg.id && x.situacao === 'Assinado' && x.turma);
  await ir(page, 'frequencia');
  await page.click('[data-a=frNova]:not([data-t])');
  await page.selectOption('#mf select[name=turma]', k.turma);
  await expect(page.locator('#frList .frrow', { hasText: semImg.nome })).toContainText('sem foto');
  await page.click('#mf [data-x]');
  // anonimização: bloqueada com contrato ativo, liberada sem
  const hoje = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const ativo = d.clientes.find(c => d.contratos.some(x => x.cliente === c.id && x.situacao === 'Assinado' && x.termino >= hoje));
  await ir(page, 'cliente-' + ativo.id);
  await page.click('[data-a=lgpdCli]');
  await expect(page.locator('#mf')).toContainText('Há contrato ativo');
  await expect(page.locator('#mf [data-x2]')).toHaveCount(0);
  await page.click('#mf [data-n]');
  const livre = d.clientes.find(c => !d.contratos.some(x => x.cliente === c.id && (x.situacao === 'Em aberto' || x.situacao === 'Assinado' && x.termino >= hoje)) && !d.cobrancas.some(x => x.cliente === c.id && x.situacao === 'Em aberto'));
  await ir(page, 'cliente-' + livre.id);
  await page.click('[data-a=lgpdCli]');
  await page.click('#mf [data-x2]');
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('anonimizados');
  const d2 = await dados(page);
  const c2 = d2.clientes.find(c => c.id === livre.id);
  expect(c2.nome).toMatch(/^Titular anonimizado/);
  expect(c2.cpf).toBe('');
  expect(c2.email).toBe('');
  for (const a of d2.alunos.filter(a => a.cliente === livre.id)) { expect(a.nome).toMatch(/^Aluno anonimizado/); expect(a.nasc).toBe(''); }
  expect(d2.cobrancas.filter(x => x.cliente === livre.id).length).toBe(d.cobrancas.filter(x => x.cliente === livre.id).length);
  expect(erros).toEqual([]);
});

async function abrirComo(browser, store, opts, rota = 'aulas-dadas') {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(bancoGestao(store, opts), { store, opts });
  const page = await ctx.newPage();
  const erros = []; page.on('pageerror', e => erros.push(e.message));
  await page.goto(URL);
  await expect(page.locator('#main h1')).toBeVisible();
  await expect(page.locator('#uniName')).toContainText('·');
  await ir(page, rota);
  return { ctx, page, erros };
}
async function baseGestao(browser) {
  const base = await browser.newPage();
  await abrirComExemplo(base);
  const store = await dados(base);
  await base.close();
  store.usuarios = [{ id: 'u_sec', nivel: 'editor', nome: 'Sônia Secretária', visto: '2026-12-01' }, { id: 'u_fin', nivel: 'editor', nome: 'Fábio Financeiro', visto: '2026-12-02' }, { id: 'u_prof', nivel: 'colaborador', nome: 'Paula Professora', visto: '2026-12-03' }];
  store.perfis = []; store.remu = [];
  return store;
}

test('valores de hora-aula: a Secretaria não vê nem lê do servidor', async ({ browser }) => {
  const store = await baseGestao(browser);
  expect(store.remuneracao.length).toBeGreaterThan(0);
  const sec = await abrirComo(browser, store, { nivel: 'editor', uid: 'u_sec' });
  await expect(sec.page.locator('#uniName')).toContainText('Secretaria');
  await expect(sec.page.locator('#main table')).toBeVisible();
  await expect(sec.page.locator('#main thead')).toContainText('Horas dadas');
  await expect(sec.page.locator('#main thead')).not.toContainText('Valor da hora');
  await expect(sec.page.locator('#main thead')).not.toContainText('A pagar');
  await expect(sec.page.locator('#main')).not.toContainText('R$');
  await sec.page.locator('[data-a=adExtrato]').first().click();
  await expect(sec.page.locator('#mf')).toContainText('Aulas dadas');
  await expect(sec.page.locator('#mf')).not.toContainText('Valor da hora');
  const lidos = await sec.page.evaluate(() => window.__lidos);
  expect(lidos).not.toContain('remuneracao');
  expect(lidos.filter(x => x.startsWith('remu'))).toEqual([]);
  expect(await sec.page.evaluate(() => window.__negados)).toEqual([]);
  // não vê a tela de perfis
  expect((await sec.page.locator('#nav a').allTextContents()).join('|')).not.toContain('Usuários e perfis');
  await ir(sec.page, 'usuarios');
  await expect(sec.page.locator('#main')).toContainText('restrita ao proprietário');
  expect(sec.erros).toEqual([]);
  await sec.ctx.close();
});

test('Proprietário define perfis; Administrador vê os valores e perde ao voltar para Secretaria', async ({ browser }) => {
  const store = await baseGestao(browser);
  const dono = await abrirComo(browser, store, { nivel: 'proprietario', uid: 'u_dono' }, 'usuarios');
  const p = dono.page;
  await expect(p.locator('#main h1')).toHaveText('Usuários e acessos');
  // quem já acessou aparece em "Acessos sem cadastro"; o Proprietário cadastra com perfil Administrador
  const solto = p.locator('#main ul.list li', { hasText: 'Sônia' });
  await solto.locator('[data-a=acNovo]').click();
  await expect(p.locator('#mf [name=nome]')).toHaveValue('Sônia Secretária');
  await expect(p.locator('#mf [name=perfil]')).toHaveValue('Secretaria');
  await p.selectOption('#mf [name=perfil]', 'Administrador');
  await p.fill('#mf [name=email]', 'sonia@exemplo.com');
  await p.click('#mf button.pri');
  await expect(aviso(p)).toContainText('cadastrado');
  await expect(p.locator('#main tbody tr', { hasText: 'Sônia' })).toContainText('Ativo');
  let S = await p.evaluate(() => ({ perfis: [...window.__S.perfis.values()], remu: [...(window.__S.remu || new Map()).values()], negados: window.__negados }));
  expect(S.negados).toEqual([]);
  expect(S.perfis.find(x => x.id === 'u_sec').perfil).toBe('Administrador');
  const copia = S.remu.find(x => x.id === 'u_sec');
  expect(Object.keys(copia.valores).length).toBe(store.remuneracao.length);
  // proprietário altera um valor: a cópia do Administrador acompanha
  await ir(p, 'aulas-dadas');
  const vh = p.locator('[data-vh]').first();
  const eid = await vh.getAttribute('data-vh');
  await vh.fill('123');
  await vh.dispatchEvent('change');
  await expect.poll(() => p.evaluate(e => window.__S.remu.get('u_sec').valores[e], eid)).toBe(123);
  const estado = await p.evaluate(() => Object.fromEntries(Object.entries(window.__S).map(([c, m]) => [c, [...m.values()]])));
  await dono.ctx.close();

  // Administrador (Editor com perfil Administrador): vê os valores, não altera
  const adm = await abrirComo(browser, estado, { nivel: 'editor', uid: 'u_sec' });
  await expect(adm.page.locator('#uniName')).toContainText('Administrador');
  await expect(adm.page.locator('#main thead')).toContainText('Valor da hora');
  await expect(adm.page.locator('#main thead')).toContainText('A pagar');
  await expect(adm.page.locator(`[data-vh="${eid}"]`)).toHaveValue('123');
  expect(await adm.page.evaluate(() => window.__lidos)).toContain('remu/u_sec');
  // Administrador também altera o valor: vai para a cópia dele, e o Proprietário aplica no cadastro
  const vh2 = adm.page.locator(`[data-vh="${eid}"]`);
  await vh2.fill('150');
  await vh2.dispatchEvent('change');
  await expect(aviso(adm.page)).toContainText('Valor salvo');
  expect(await adm.page.evaluate(e => window.__S.remu.get('u_sec').alt[e].v, eid)).toBe(150);
  expect(await adm.page.evaluate(() => window.__negados)).toEqual([]);
  expect(adm.erros).toEqual([]);
  const estadoAdm = await adm.page.evaluate(() => Object.fromEntries(Object.entries(window.__S).map(([c, m]) => [c, [...m.values()]])));
  await adm.ctx.close();
  const donoM = await abrirComo(browser, estadoAdm, { nivel: 'proprietario', uid: 'u_dono' }, 'aulas-dadas');
  await expect.poll(() => donoM.page.evaluate(e => window.__S.remuneracao.get(e).valorHora, eid)).toBe(150);
  await expect.poll(() => donoM.page.evaluate(e => window.__S.remu.get('u_sec').valores[e], eid)).toBe(150);
  await donoM.ctx.close();

  // Outro Editor sem perfil definido não consegue ler a cópia de ninguém
  const fin = await abrirComo(browser, estado, { nivel: 'editor', uid: 'u_fin' });
  await expect(fin.page.locator('#main thead')).not.toContainText('Valor da hora');
  const negado = await fin.page.evaluate(() => window.claude.use('db').then(db => db.collection('remu').doc('u_sec').get().then(() => 'leu', e => e.code)));
  expect(negado).toBe('permission_denied');
  await fin.ctx.close();

  // Proprietário volta o perfil para Secretaria: a cópia é apagada
  const dono2 = await abrirComo(browser, estado, { nivel: 'proprietario', uid: 'u_dono' }, 'usuarios');
  await dono2.page.locator('#main tbody tr', { hasText: 'Sônia' }).locator('[data-a=acEdit]').click();
  await dono2.page.selectOption('#mf [name=perfil]', 'Secretaria');
  await dono2.page.click('#mf button.pri');
  await expect(aviso(dono2.page)).toContainText('Cadastro atualizado');
  await expect.poll(() => dono2.page.evaluate(() => window.__S.remu.has('u_sec'))).toBe(false);
  await dono2.ctx.close();
});

test('Editor com perfil Educador vê só o pedagógico', async ({ browser }) => {
  const store = await baseGestao(browser);
  store.perfis = [{ id: 'u_sec', perfil: 'Educador' }];
  const ed = await abrirComo(browser, store, { nivel: 'editor', uid: 'u_sec' }, 'painel');
  await expect(ed.page.locator('#uniName')).toContainText('Educador');
  const menu = (await ed.page.locator('#nav a').allTextContents()).join('|');
  for (const proibido of ['Cobranças', 'Clientes', 'Aulas dadas', 'Usuários e acessos']) expect(menu).not.toContain(proibido);
  expect(menu).toContain('Frequência');
  await ed.ctx.close();
});

test('ao abrir, o Proprietário atualiza as cópias de valores dos Administradores', async ({ browser }) => {
  const store = await baseGestao(browser);
  store.perfis = [{ id: 'u_sec', perfil: 'Administrador' }];
  store.remu = [{ id: 'u_fin', valores: { x: 1 } }];
  const dono = await abrirComo(browser, store, { nivel: 'proprietario', uid: 'u_dono' }, 'usuarios');
  await expect.poll(() => dono.page.evaluate(() => [...window.__S.remu.keys()].join(','))).toBe('u_sec');
  expect(await dono.page.evaluate(() => Object.keys(window.__S.remu.get('u_sec').valores).length)).toBe(store.remuneracao.length);
  await dono.ctx.close();
});

test('quadras: painel do dia, grade semanal, conflito bloqueado e cadastro de quadra', async ({ page }) => {
  const erros = await abrirComExemplo(page);
  const d = await dados(page);
  const t = d.turmas.find(x => x.quadra && x.dias.includes(1));
  // próxima segunda-feira
  const hoje = new Date(); const seg = new Date(hoje); seg.setDate(hoje.getDate() + ((8 - hoje.getDay()) % 7 || 7));
  const dia = new Date(seg.getTime() - seg.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  await ir(page, 'quadras');
  await page.fill('[data-set="qd.d"]', dia);
  await page.dispatchEvent('[data-set="qd.d"]', 'change');
  await expect(page.locator('.qb', { hasText: t.nome.replace(/^\d{4}\s+\d+\s+/, '') })).toBeVisible();
  await expect(page.locator('.qw')).toContainText('Ponta Negra · Guga');
  await expect(page.locator('.qw')).toContainText('ALOF · Quadra 3');
  // outra turma na mesma quadra e horário: o sistema recusa
  const outra = d.turmas.find(x => x.id !== t.id && x.modulo === t.modulo && !x.encerrada);
  await ir(page, 'turmas');
  await page.click(`[data-a=edit][data-id="${outra.id}"]`);
  await page.fill('#f_hIni', t.hIni); await page.fill('#f_hFim', t.hFim);
  await page.locator('[name=dias]').evaluateAll((els, ds) => els.forEach(e => { e.checked = ds.includes(+e.value); }), t.dias);
  await page.selectOption('#f_quadra', t.quadra);
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('Conflito');
  await page.click('#mf [data-n]');
  // cadastrar nova quadra
  await ir(page, 'quadras');
  await page.click('[data-a=qdGerir]');
  await page.click('#qdAdd');
  await page.locator('[data-qn]').last().fill('Quadra Nova');
  await page.locator('[data-qp]').last().selectOption('Saibro');
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('Quadras salvas');
  await expect(page.locator('.qw')).toContainText('Quadra Nova');
  expect((await dados(page)).modulos.some(m => (m.quadras || []).some(q => q.nome === 'Quadra Nova' && q.piso === 'Saibro'))).toBe(true);
  expect(erros).toEqual([]);
});

test('locações avulsas: conflito com aula bloqueado, série semanal, pagamento e painel', async ({ page }) => {
  const erros = await abrirComExemplo(page);
  const d = await dados(page);
  const t = d.turmas.find(x => x.quadra && x.dias.includes(1) && !x.encerrada);
  const hoje = new Date(); const seg = new Date(hoje); seg.setDate(hoje.getDate() + ((8 - hoje.getDay()) % 7 || 7));
  const dia = new Date(seg.getTime() - seg.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  await ir(page, 'locacoes');
  await expect(page.locator('#main h1')).toHaveText('Locações de quadra');
  await page.click('.hd [data-a=locNova]');
  await page.selectOption('#mf [name=quadra]', t.quadra);
  await page.fill('#mf [name=data]', dia);
  await page.fill('#mf [name=hIni]', t.hIni);
  await page.fill('#mf [name=hFim]', t.hFim);
  await page.dispatchEvent('#mf [name=hFim]', 'change');
  await page.fill('#mf [name=nome]', 'Locatário Teste');
  await expect(page.locator('#locInfo')).toContainText('Ocupada');
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('Quadra ocupada');
  // horário livre, repetindo por 3 semanas
  await page.fill('#mf [name=hIni]', '23:00');
  await page.fill('#mf [name=hFim]', '23:59');
  await page.dispatchEvent('#mf [name=hFim]', 'change');
  await expect(page.locator('#locInfo')).toContainText('livre');
  await page.selectOption('#mf [name=rep]', '3');
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('3 locações reservadas');
  let ls = (await dados(page)).locacoes.filter(l => l.nome === 'Locatário Teste');
  expect(ls.length).toBe(3);
  expect(new Set(ls.map(l => l.grupo)).size).toBe(1);
  // aparece no painel de quadras
  await ir(page, 'quadras');
  await page.fill('[data-set="qd.d"]', dia);
  await page.dispatchEvent('[data-set="qd.d"]', 'change');
  await expect(page.locator('.qb.lc', { hasText: 'Locatário Teste' })).toBeVisible();
  // registrar pagamento
  await ir(page, 'locacoes');
  await page.fill('[data-set="lc.m"]', dia.slice(0, 7));
  await page.dispatchEvent('[data-set="lc.m"]', 'change');
  const id = ls.sort((a, b) => a.data.localeCompare(b.data))[0].id;
  await page.click(`[data-a=locPagar][data-id="${id}"]`);
  await page.selectOption('#mf [name=forma]', 'Pix');
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('Pagamento registrado');
  ls = (await dados(page)).locacoes;
  const pg = ls.find(l => l.id === id);
  expect(pg.status).toBe('Paga'); expect(pg.forma).toBe('Pix');
  expect(erros).toEqual([]);
});

test('quadras: tipo de uso, cancelar aula com motivo e alugar o horário liberado', async ({ page }) => {
  const erros = await abrirComExemplo(page);
  const d = await dados(page);
  const pn = d.modulos.find(m => m.nome === 'Ponta Negra');
  const t = d.turmas.find(x => !x.encerrada && x.quadra === pn.quadras[0].id && x.dias.length);
  // próxima data de aula da turma
  let dia = '';
  for (let i = 1; i <= 14 && !dia; i++) { const x = new Date(); x.setDate(x.getDate() + i); const iso = new Date(x.getTime() - x.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); if (t.dias.includes(x.getDay()) && !d.frequencias.some(f => f.id === t.id + '_' + iso)) dia = iso; }
  // Guga passa a ser só de aulas
  await ir(page, 'quadras');
  await page.click('[data-a=qdGerir]');
  await page.selectOption('#mf [name=mod]', pn.id);
  await page.locator('[data-qu]').first().selectOption('aulas');
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('Quadras salvas');
  // locação fora de aula cancelada é recusada
  await page.click('.hd [data-a=locNova]');
  await page.selectOption('#mf [name=quadra]', t.quadra);
  await page.fill('#mf [name=data]', dia);
  await page.fill('#mf [name=hIni]', t.hIni);
  await page.fill('#mf [name=hFim]', t.hFim);
  await page.dispatchEvent('#mf [name=hFim]', 'change');
  await page.fill('#mf [name=nome]', 'Cliente Avulso');
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('Quadra ocupada');
  await page.click('#mf [data-n]');
  // cancelar a aula pelo painel, com motivo obrigatório
  await page.fill('[data-set="qd.d"]', dia);
  await page.dispatchEvent('[data-set="qd.d"]', 'change');
  await page.click(`.qb[data-t="${t.id}"][data-d="${dia}"]`);
  await page.click('[data-qa=cancelar]');
  await expect(aviso(page)).toContainText('motivo');
  await page.fill('#mf [name=motivo]', 'Professor em curso');
  await page.click('[data-qa=cancelar]');
  await expect(aviso(page)).toContainText('Aula cancelada');
  const f = (await dados(page)).frequencias.find(x => x.id === t.id + '_' + dia);
  expect(f.semAula).toBe(true); expect(f.motivo).toBe('Professor em curso');
  // alugar o horário liberado
  await page.click('[data-qa=alugar]');
  await expect(page.locator('#locInfo')).toContainText('aula cancelada');
  await page.fill('#mf [name=nome]', 'Cliente Avulso');
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('Locação reservada');
  const l = (await dados(page)).locacoes.find(x => x.nome === 'Cliente Avulso');
  expect(l.aulaCanc).toBe(t.id); expect(l.hIni).toBe(t.hIni); expect(l.hFim).toBe(t.hFim);
  // não dá para desfazer o cancelamento com o horário alugado
  await page.click(`.qb[data-t="${t.id}"][data-d="${dia}"]`);
  await page.click('[data-qa=desfazer]');
  await expect(aviso(page)).toContainText('alugado');
  expect(erros).toEqual([]);
});

test('calendário de módulo: datas da semana e reserva de locação no espaço vazio', async ({ page }) => {
  const erros = await abrirComExemplo(page);
  const d = await dados(page);
  const pn = d.modulos.find(m => m.nome === 'Ponta Negra');
  await ir(page, 'calmod');
  await page.click('[data-a=cmVis][data-v=semana]');
  await page.selectOption('#cmMod', pn.id);
  const antes = await page.locator('.wk .dh small').first().innerText();
  await page.click('[data-a=cmSem][data-n="1"]');
  await expect(page.locator('.wk .dh small').first()).not.toHaveText(antes);
  const cab = await page.$$eval('.wk .dh', x => x.map(y => y.innerText));
  expect(cab).toHaveLength(6);
  for (const c of cab) expect(c).toMatch(/\d{2}\/\d{2}/);
  const cel = page.locator('.wk .wv:empty').first();
  const [dia, hora] = await cel.evaluate(e => [e.dataset.d, e.dataset.h]);
  await cel.click();
  await expect(page.locator('#mf [name=data]')).toHaveValue(dia);
  await expect(page.locator('#mf [name=hIni]')).toHaveValue(hora);
  await expect(page.locator('#locInfo')).toContainText('livre');
  await page.fill('#mf [name=nome]', 'Reserva Calendário');
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('Locação reservada');
  await expect(page.locator('.wk .cl.lc', { hasText: 'Reserva' })).toBeVisible();
  expect(erros).toEqual([]);
});

test('backup: apagar tudo e recarregar o exemplo exige confirmação e troca os locais antigos', async ({ page }) => {
  const erros = await abrirComExemplo(page);
  await page.waitForTimeout(400);
  await page.evaluate(() => { const k = 'controleerp-v1', j = JSON.parse(localStorage.getItem(k)); j.modulos[0].nome = 'Sede Centro'; localStorage.setItem(k, JSON.stringify(j)); });
  await page.reload();
  await ir(page, 'backup');
  await page.click('[data-a=seedReset]');
  await page.click('#mf button.warn');
  await expect(aviso(page)).toContainText('APAGAR');
  await page.fill('#mf [name=cf]', 'APAGAR');
  await page.click('#mf button.warn');
  await expect(page).toHaveURL(/#painel/);
  const d = await dados(page);
  expect(d.modulos.map(m => m.nome)).not.toContain('Sede Centro');
  expect(d.modulos.map(m => m.nome)).toEqual(expect.arrayContaining(['Ponta Negra', 'ALOF']));
  expect(erros).toEqual([]);
});

test('usuários: cadastro antes do acesso, vínculo pelo nome, professor só com as próprias turmas e bloqueio', async ({ browser }) => {
  const store = await baseGestao(browser);
  const edu = store.educadores[0];
  const dono = await abrirComo(browser, store, { nivel: 'proprietario', uid: 'u_dono' }, 'usuarios');
  const p = dono.page;
  await expect(p.locator('#main')).toContainText('O que cada perfil pode fazer');
  // cadastra a professora: vínculo automático com a conta de mesmo nome
  await p.click('.hd [data-a=acNovo]');
  await p.fill('#mf [name=nome]', 'Paula Professora');
  await p.selectOption('#mf [name=perfil]', 'Educador');
  await p.selectOption('#mf [name=educador]', edu.id);
  await p.check('#mf [name=soMinhas]');
  await p.click('#mf button.pri');
  await expect.poll(() => p.evaluate(() => (window.__S.perfis.get('u_prof') || {}).educador)).toBe(edu.id);
  // cadastra alguém que ainda não acessou
  await p.click('.hd [data-a=acNovo]');
  await p.fill('#mf [name=nome]', 'Novo Colaborador');
  await p.click('#mf button.pri');
  await expect(p.locator('#main tbody tr', { hasText: 'Novo Colaborador' })).toContainText('Aguardando');
  // bloqueia o Fábio (cadastra pela lista de acessos sem cadastro e bloqueia)
  await p.locator('#main ul.list li', { hasText: 'Fábio' }).locator('[data-a=acNovo]').click();
  await p.click('#mf button.pri');
  await p.locator('#main tbody tr', { hasText: 'Fábio' }).locator('[data-a=acBloq]').click();
  await p.click('#mf button.pri');
  await expect.poll(() => p.evaluate(() => (window.__S.perfis.get('u_fin') || {}).perfil)).toBe('Bloqueado');
  expect(await p.evaluate(() => window.__negados)).toEqual([]);
  const estado = await p.evaluate(() => Object.fromEntries(Object.entries(window.__S).map(([c, m]) => [c, [...m.values()]])));
  expect(dono.erros).toEqual([]);
  await dono.ctx.close();

  // professora vê só as turmas dela
  const prof = await abrirComo(browser, estado, { nivel: 'colaborador', uid: 'u_prof' }, 'frequencia');
  await expect(prof.page.locator('#uniName')).toContainText('Educador');
  const minhas = [...store.turmas.filter(t => !t.encerrada && t.educador === edu.id).map(t => t.id), ...store.frequencias.filter(f => f.prof === edu.id).map(f => f.turma)];
  const vistas = await prof.page.evaluate(() => [...document.querySelectorAll('[data-t]')].map(e => e.dataset.t));
  expect(vistas.length).toBeGreaterThan(0);
  for (const t of new Set(vistas)) expect(minhas).toContain(t);
  await prof.ctx.close();

  // Fábio bloqueado
  const fin = await abrirComo(browser, estado, { nivel: 'editor', uid: 'u_fin' }, 'painel');
  await expect(fin.page.locator('#main')).toContainText('Acesso bloqueado');
  await expect(fin.page.locator('#nav a')).toHaveCount(0);
  await fin.ctx.close();
});

test('aula cancelada: registrar a locação na própria janela, com locatário e forma de pagamento', async ({ page }) => {
  const erros = await abrirComExemplo(page);
  const d = await dados(page);
  const fc = d.frequencias.find(f => f.semAula && f.motivo === 'Chuva');
  await ir(page, 'calmod');
  await page.click('[data-a=cmVis][data-v=semana]');
  await page.fill('[data-set="cm.w"]', fc.data);
  await page.dispatchEvent('[data-set="cm.w"]', 'change');
  await page.click(`.cl.cxl[data-t="${fc.turma}"][data-d="${fc.data}"]`);
  await page.click('[data-qa=locar]');
  await expect(aviso(page)).toContainText('quem está locando');
  await page.fill('#mf [name=ln]', 'João Locatário');
  await page.selectOption('#mf [name=lf]', 'Pix');
  await page.click('[data-qa=locar]');
  await expect(aviso(page)).toContainText('registrada e paga');
  await expect(page.locator('#mf .note')).toContainText('alugado para João Locatário');
  const l = (await dados(page)).locacoes.find(x => x.nome === 'João Locatário');
  expect(l.status).toBe('Paga'); expect(l.forma).toBe('Pix'); expect(l.aulaCanc).toBe(fc.turma); expect(l.data).toBe(fc.data);
  await page.click('#mf [data-n]');
  await expect(page.locator('.wk .cl.lc', { hasText: 'João' })).toBeVisible();
  // espaço em branco de dia passado também abre a locação
  await page.locator('.wk .wv.past:empty').first().click();
  await expect(page.locator('#mf h2')).toHaveText('Nova locação de quadra');
  expect(erros).toEqual([]);
});

test('calendário: painel com as seis quadras das unidades, dia da semana com data e locação no espaço vazio', async ({ page }) => {
  const erros = await abrirComExemplo(page);
  await ir(page, 'calmod');
  await expect(page.locator('.wq .uh')).toHaveText(['Ponta Negra', 'ALOF']);
  await expect(page.locator('.wq .qh2')).toHaveCount(6);
  const tabs = await page.locator('.dtabs .btn').allInnerTexts();
  expect(tabs).toHaveLength(6);
  for (const t of tabs) expect(t.replace(/\s+/g, ' ')).toMatch(/^(Seg|Ter|Qua|Qui|Sex|Sáb) \d{2}\/\d{2}$/);
  await page.locator('.dtabs .btn').nth(2).click();
  await expect(page.locator('.dtabs .btn.pri')).toContainText(tabs[2].split(/\s/)[0]);
  const cel = page.locator('.wq .wv:empty').last();
  const q = await cel.getAttribute('data-q');
  await cel.click();
  await expect(page.locator('#mf [name=quadra]')).toHaveValue(q);
  await expect(page.locator('#locInfo')).toContainText('livre');
  await page.fill('#mf [name=nome]', 'Cliente Painel');
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('Locação reservada');
  await expect(page.locator('.wq .cl.lc', { hasText: 'Cliente' })).toBeVisible();
  expect(erros).toEqual([]);
});

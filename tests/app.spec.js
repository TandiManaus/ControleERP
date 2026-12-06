const { test, expect } = require('@playwright/test');
const { URL, abrirComExemplo, ir, aviso, dados, bancoEducador } = require('./helpers');

const TELAS = ['painel','unidade','modulos','convenios','clientes','clientes-emails','alunos','alunos-inativos','educadores','turmas','turmas-replicar','calmod','cobrancas','lotes','retornos','quitacao','rel-faturamento','rel-recebidos','rel-areceber','planos','planos-modelos','frequencia','progressoes','atividades','objetivos','calendario','eventos','auditoria','backup','ajuda'];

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
  const cli = await page.evaluate(() => { const j = JSON.parse(localStorage.getItem('controleerp-v1')); return j.contratos.find(k => k.situacao === 'Assinado' && k.tipo !== 'Evento' && j.cobrancas.some(c => c.contrato === k.id && c.situacao === 'Em aberto')).cliente; });
  await ir(page, 'cliente-' + cli);
  await page.click('[data-a=conEdit] >> nth=0');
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
  for (const proibido of ['Cobranças', 'Clientes', 'Relatórios', 'Backup', 'Auditoria', 'Unidades']) expect(menu.join('|')).not.toContain(proibido);
  await ir(page, 'cobrancas');
  await expect(page.locator('#main')).toContainText('restrita');
  await ir(page, 'turmas');
  await expect(page.locator('#main [data-a=edit]')).toHaveCount(0);
  await ir(page, 'frequencia');
  await page.click('[data-a=frNova][data-t] >> nth=0');
  await page.click('#mf button.pri');
  await expect(aviso(page)).toContainText('Ficha salva');
  expect(await page.evaluate(() => window.__negados)).toEqual([]);
  expect(erros).toEqual([]);
  await ctx.close();
});

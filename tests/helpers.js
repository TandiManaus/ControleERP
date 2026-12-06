const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');

/** Abre o app em modo local (perfil secretaria) e carrega os dados de exemplo. */
async function abrirComExemplo(page) {
  const erros = [];
  page.on('pageerror', e => erros.push(e.message));
  page.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  await page.goto(URL);
  await page.click('[data-a=seed]');
  await page.waitForFunction(() => document.querySelector('#main h1')?.textContent.includes('cobranças em atraso'));
  return erros;
}
const ir = async (page, h) => { await page.evaluate(x => { location.hash = x; }, h); await page.waitForTimeout(120); };
const aviso = page => page.locator('#toast');
// O app grava no navegador com um pequeno atraso (150 ms); espera a gravação antes de ler.
const dados = async page => { await page.waitForTimeout(400); return page.evaluate(() => JSON.parse(localStorage.getItem('controleerp-v1'))); };

/**
 * Banco simulado que aplica as mesmas regras de acesso declaradas no artefato
 * para o perfil Colaborador (educador): lê o pedagógico e os cadastros básicos,
 * grava só planos, frequências, progressões e o próprio histórico.
 */
function bancoEducador(store) {
  return ({ store }) => {
    const LER = new Set(['unidade','modulos','educadores','turmas','alunos','contratos','calendario','eventos','atividades','objetivos','planos','frequencias','progressoes']);
    const GRAVAR = new Set(['planos','frequencias','progressoes']);
    const S = {}; for (const [c, arr] of Object.entries(store)) if (c !== 'log') S[c] = new Map(arr.map(r => [r.id, r]));
    window.__gravados = []; window.__negados = [];
    const subs = {};
    const snap = c => ({ docs: [...(LER.has(c) ? (S[c] || new Map()).values() : [])].map(r => ({ id: r.id, exists: true, data: () => r, metadata: { fromCache: false } })), metadata: { fromCache: false, hasPendingWrites: false } });
    const doc = caminho => ({
      get: async () => ({ exists: false }),
      set: async d => {
        const [c, id] = caminho.split('/');
        if (c === 'log') { window.__gravados.push('log'); return; }
        if (!GRAVAR.has(c)) { window.__negados.push(caminho); throw { code: 'invalid_argument' }; }
        (S[c] = S[c] || new Map()).set(id, d); window.__gravados.push(c); (subs[c] || []).forEach(f => f(snap(c)));
      },
      delete: async () => { throw { code: 'invalid_argument' }; },
      collection: sub => ({ doc: id => doc(caminho + '/' + sub + '/' + id) }),
    });
    const db = { collection: c => ({ onSnapshot: next => { (subs[c] = subs[c] || []).push(next); setTimeout(() => next(snap(c)), 10); return () => {}; }, doc: id => doc(c + '/' + id) }) };
    const user = { id: async () => 'u_educador', canEdit: async () => false, isOwner: async () => false, can: async () => true, profiles: async ids => Object.fromEntries(ids.map(i => [i, { name: 'Educador' }])) };
    window.claude = { use: async n => (n === 'db' ? db : n === 'user' ? user : null) };
  };
}
/**
 * Banco simulado para os perfis Administrador (proprietário) e Secretaria (editor):
 * a secretaria lê e grava tudo, menos a coleção de valores de hora-aula (remuneracao),
 * que só o proprietário acessa.
 */
function bancoGestao(store, dono) {
  return ({ store, dono }) => {
    const S = {}; for (const [c, arr] of Object.entries(store)) S[c] = new Map(arr.map(r => [r.id, r]));
    window.__negados = []; window.__lidos = [];
    const subs = {};
    const pode = c => c !== 'remuneracao' || dono;
    const snap = c => ({ docs: [...(S[c] || new Map()).values()].map(r => ({ id: r.id, exists: true, data: () => r, metadata: { fromCache: false } })), metadata: { fromCache: false, hasPendingWrites: false } });
    const doc = caminho => ({
      get: async () => ({ exists: false }),
      set: async d => { const [c, id] = caminho.split('/'); if (!pode(c)) { window.__negados.push(caminho); throw { code: 'permission_denied' }; } (S[c] = S[c] || new Map()).set(id, d); (subs[c] || []).forEach(f => f(snap(c))); },
      delete: async () => { const [c, id] = caminho.split('/'); if (!pode(c)) throw { code: 'permission_denied' }; S[c] && S[c].delete(id); (subs[c] || []).forEach(f => f(snap(c))); },
      collection: sub => ({ doc: id => doc(caminho + '/' + sub + '/' + id) }),
    });
    const db = { collection: c => ({ onSnapshot: (next, err) => { window.__lidos.push(c); if (!pode(c)) { window.__negados.push(c); setTimeout(() => err && err({ code: 'permission_denied' }), 10); return () => {}; } (subs[c] = subs[c] || []).push(next); setTimeout(() => next(snap(c)), 10); return () => {}; }, doc: id => doc(c + '/' + id) }) };
    const user = { id: async () => dono ? 'u_dono' : 'u_secretaria', canEdit: async () => true, isOwner: async () => dono, can: async () => true, profiles: async ids => Object.fromEntries(ids.map(i => [i, { name: dono ? 'Administrador' : 'Secretaria' }])) };
    window.claude = { use: async n => (n === 'db' ? db : n === 'user' ? user : null) };
  };
}
module.exports = { URL, abrirComExemplo, ir, aviso, dados, bancoEducador, bancoGestao };

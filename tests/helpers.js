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
    const LER = new Set(['unidade','modulos','educadores','turmas','alunos','contratos','calendario','eventos','atividades','objetivos','locacoes','planos','frequencias','progressoes']);
    const GRAVAR = new Set(['planos','frequencias','progressoes','usuarios']);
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
 * Banco simulado que aplica as mesmas regras de acesso declaradas no artefato
 * (níveis view < interact < admin < owner e documentos {self}), para testar
 * Proprietário, Editor e Colaborador. opts: { nivel: 'proprietario'|'editor'|'colaborador', uid }.
 */
function bancoGestao(store, opts) {
  return ({ store, opts }) => {
    const REGRAS = [['', 'admin', 'admin'], ['unidade', 'interact', 'admin'], ['modulos', 'interact', 'admin'], ['educadores', 'interact', 'admin'], ['turmas', 'interact', 'admin'], ['alunos', 'interact', 'admin'], ['contratos', 'interact', 'admin'], ['calendario', 'interact', 'admin'], ['eventos', 'interact', 'admin'], ['atividades', 'interact', 'admin'], ['objetivos', 'interact', 'admin'], ['locacoes', 'interact', 'admin'], ['planos', 'interact', 'interact'], ['frequencias', 'interact', 'interact'], ['progressoes', 'interact', 'interact'], ['remuneracao', 'owner', 'owner'], ['remu', 'owner', 'owner'], ['remu/{self}', 'admin', 'owner'], ['perfis', 'admin', 'owner'], ['perfis/{self}', 'interact', 'owner'], ['usuarios', 'owner', 'owner'], ['usuarios/{self}', 'interact', 'interact'], ['acessos', 'owner', 'owner'], ['log', 'admin', 'admin'], ['log/{self}', 'interact', 'interact']];
    const N = { view: 1, interact: 2, admin: 3, owner: 4 }, eu = { proprietario: 4, editor: 3, colaborador: 2 }[opts.nivel], uid = opts.uid;
    const regra = (c, id) => REGRAS.find(r => id && id === uid && r[0] === c + '/{self}') || REGRAS.find(r => r[0] === c) || REGRAS[0];
    const pode = (c, id, w) => eu >= N[regra(c, id)[w ? 2 : 1]];
    const S = {}; for (const [c, arr] of Object.entries(store)) S[c] = new Map(arr.map(r => [r.id, r]));
    window.__negados = []; window.__lidos = []; window.__gravados = [];
    const subs = {};
    const snap = c => ({ docs: [...(S[c] || new Map()).values()].map(r => ({ id: r.id, exists: true, data: () => r, metadata: { fromCache: false } })), metadata: { fromCache: false, hasPendingWrites: false } });
    const doc = caminho => {
      const [c, id] = caminho.split('/');
      return {
        get: async () => { if (!pode(c, id, false)) { window.__negados.push('ler ' + caminho); throw { code: 'permission_denied' }; } window.__lidos.push(caminho); const r = (S[c] || new Map()).get(id); return { exists: !!r, data: () => r }; },
        set: async d => { if (caminho.split('/').length > 2) return; if (!pode(c, id, true)) { window.__negados.push(caminho); throw { code: 'permission_denied' }; } (S[c] = S[c] || new Map()).set(id, d); window.__gravados.push(caminho); (subs[c] || []).forEach(f => f(snap(c))); },
        delete: async () => { if (!pode(c, id, true)) { window.__negados.push('apagar ' + caminho); throw { code: 'permission_denied' }; } S[c] && S[c].delete(id); window.__gravados.push('apagou ' + caminho); (subs[c] || []).forEach(f => f(snap(c))); },
        collection: sub => ({ doc: x => doc(caminho + '/' + sub + '/' + x) }),
      };
    };
    const db = { collection: c => ({ onSnapshot: (next, err) => { window.__lidos.push(c); if (!pode(c, null, false)) { setTimeout(() => next({ docs: [], metadata: { fromCache: false } }), 10); return () => {}; } (subs[c] = subs[c] || []).push(next); setTimeout(() => next(snap(c)), 10); return () => {}; }, doc: id => doc(c + '/' + id) }) };
    window.__S = S;
    const user = { id: async () => uid, canEdit: async () => eu >= 3, isOwner: async () => eu === 4, can: async () => true, profiles: async ids => Object.fromEntries(ids.map(i => [i, { name: (store.usuarios || []).find(u => u.id === i)?.nome || 'Pessoa ' + i }])) };
    window.claude = { use: async n => (n === 'db' ? db : n === 'user' ? user : null) };
  };
}
module.exports = { URL, abrirComExemplo, ir, aviso, dados, bancoEducador, bancoGestao };

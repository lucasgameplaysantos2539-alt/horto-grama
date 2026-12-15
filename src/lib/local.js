// BANCO LOCAL — todos os dados ficam salvos no próprio celular (localStorage).
// Não precisa de internet, conta, e-mail nem senha.
// As regras são as mesmas do banco antigo: o estoque nunca fica negativo, toda
// alteração vira uma movimentação no histórico e nada é apagado (só estornado).
import { valorCentavos } from './calc.js';

const CHAVE = 'horto.demo.dados'; // mesmo nome de antes: quem usou o modo demonstração não perde nada
const vazio = () => ({ estoque: null, movs: [], proximo: 1 });

function ler() {
  try { return JSON.parse(localStorage.getItem(CHAVE) || 'null') || vazio(); }
  catch { return vazio(); }
}
function gravar(s) {
  try { localStorage.setItem(CHAVE, JSON.stringify(s)); }
  catch { throw new Error('Não foi possível salvar: a memória do app está cheia.'); }
}

/** Pede ao navegador para não apagar os dados quando faltar espaço. */
export function protegerDados() {
  try { navigator.storage?.persist?.(); } catch { /* ignora */ }
}

function movimentar(s, tipo, tapetes, valor, obs, extra = {}) {
  if (!s.estoque) throw new Error('Cadastre o estoque inicial primeiro.');
  const ant = s.estoque.saldo_tapetes;
  if (ant + tapetes < 0) throw new Error(`Estoque insuficiente: há apenas ${(ant / 4).toLocaleString('pt-BR')} m² (${ant} tapetes).`);
  const m = {
    id: s.proximo++, tipo, tapetes, valor_centavos: valor || 0,
    preco_m2_centavos: tipo === 'saida' ? s.estoque.preco_m2_centavos : null,
    saldo_anterior: ant, saldo_apos: ant + tapetes, observacao: obs?.trim() || null,
    data_ref: null, estorno_de: null, estornado_por: null, criado_em: new Date().toISOString(), ...extra,
  };
  s.estoque.saldo_tapetes += tapetes;
  s.estoque.atualizado_em = m.criado_em;
  s.movs.push(m);
  return m;
}
const copia = (v) => (v == null ? v : JSON.parse(JSON.stringify(v)));
const op = (fn) => async (...a) => { const s = ler(); const r = fn(s, ...a); gravar(s); return copia(r); };
const consulta = (fn) => async (...a) => copia(fn(ler(), ...a));

export const local = {
  iniciarEstoque: op((s, tapetes, data, obs) => {
    if (s.estoque) throw new Error('O estoque inicial já foi cadastrado. Use "Ajustar estoque".');
    if (!(tapetes >= 0)) throw new Error('Quantidade inválida.');
    s.estoque = { saldo_tapetes: 0, preco_m2_centavos: 1490, alerta_minimo_tapetes: 0, iniciado_em: new Date().toISOString() };
    return movimentar(s, 'inicial', tapetes, 0, obs, { data_ref: data });
  }),
  registrarSaida: op((s, t, obs) => {
    if (!(t > 0)) throw new Error('Informe uma quantidade maior que zero.');
    return movimentar(s, 'saida', -t, valorCentavos(t, s.estoque?.preco_m2_centavos), obs);
  }),
  registrarEntrada: op((s, t, obs) => {
    if (!(t > 0)) throw new Error('Informe uma quantidade maior que zero.');
    return movimentar(s, 'entrada', t, 0, obs);
  }),
  ajustarEstoque: op((s, real, just, data) => {
    if ((just || '').trim().length < 3) throw new Error('Informe a justificativa do ajuste.');
    if (!s.estoque) throw new Error('Cadastre o estoque inicial primeiro.');
    if (!(real >= 0)) throw new Error('Quantidade inválida.');
    if (real === s.estoque.saldo_tapetes) throw new Error('O estoque real é igual ao do app — não há o que ajustar.');
    return movimentar(s, 'ajuste', real - s.estoque.saldo_tapetes, 0, just, { data_ref: data });
  }),
  estornar: op((s, id, motivo) => {
    if ((motivo || '').trim().length < 3) throw new Error('Informe o motivo do estorno.');
    const o = s.movs.find((m) => m.id === id);
    if (!o) throw new Error('Movimentação não encontrada.');
    if (!['saida', 'entrada', 'ajuste'].includes(o.tipo)) throw new Error('Este tipo de movimentação não pode ser estornado.');
    if (o.estornado_por) throw new Error('Esta movimentação já foi estornada.');
    const m = movimentar(s, 'estorno', -o.tapetes, -o.valor_centavos, `Estorno de #${o.id}: ${motivo.trim()}`, { estorno_de: o.id });
    o.estornado_por = m.id;
    return m;
  }),
  salvarConfig: op((s, preco, alerta) => {
    if (!s.estoque) throw new Error('Cadastre o estoque inicial primeiro.');
    s.estoque.preco_m2_centavos = preco;
    s.estoque.alerta_minimo_tapetes = Math.max(alerta || 0, 0);
    return s.estoque;
  }),
  lerEstoque: consulta((s) => s.estoque),
  listar: consulta((s, { de, ate, tipo, limite } = {}) => {
    let r = s.movs.filter((m) => (!de || new Date(m.criado_em) >= de) && (!ate || new Date(m.criado_em) < ate) && (!tipo || m.tipo === tipo));
    r = r.sort((a, b) => b.criado_em.localeCompare(a.criado_em) || b.id - a.id);
    return limite ? r.slice(0, limite) : r;
  }),
};

const TIPOS = ['inicial', 'entrada', 'saida', 'ajuste', 'estorno'];

/**
 * Restaura um backup (.json) gerado pelo app. Confere tudo antes de trocar os
 * dados; se algo estiver errado, nada é alterado. Devolve um resumo.
 */
export function restaurarBackup(texto) {
  let b;
  try { b = JSON.parse(texto); } catch { throw new Error('Este arquivo não é um backup válido.'); }
  if (b?.app !== 'horto-grama' || !b.estoque || !Array.isArray(b.movimentacoes)) throw new Error('Este arquivo não é um backup do Horto · Grama.');
  const movs = b.movimentacoes.map((m) => ({ ...m, id: Number(m.id), tapetes: Number(m.tapetes), valor_centavos: Number(m.valor_centavos) || 0, saldo_apos: Number(m.saldo_apos) }));
  for (const m of movs) {
    if (!Number.isInteger(m.id) || !Number.isInteger(m.tapetes) || !TIPOS.includes(m.tipo) || !m.criado_em) throw new Error(`Backup com movimentação inválida (#${m.id}).`);
  }
  const saldo = Number(b.estoque.saldo_tapetes);
  if (!Number.isInteger(saldo) || saldo < 0) throw new Error('Backup com estoque inválido.');
  const soma = movs.reduce((t, m) => t + m.tapetes, 0);
  if (movs.length && soma !== saldo) throw new Error('O backup está incompleto: o saldo não bate com as movimentações.');
  const estoque = {
    saldo_tapetes: saldo,
    preco_m2_centavos: Number(b.estoque.preco_m2_centavos) || 1490,
    alerta_minimo_tapetes: Number(b.estoque.alerta_minimo_tapetes) || 0,
    iniciado_em: b.estoque.iniciado_em || new Date().toISOString(),
    atualizado_em: b.estoque.atualizado_em || null,
  };
  const proximo = movs.reduce((mx, m) => Math.max(mx, m.id), 0) + 1;
  gravar({ estoque, movs, proximo });
  return { movimentacoes: movs.length, saldo };
}

/**
 * Apaga o histórico de movimentações e começa um novo ciclo.
 * - novoTapetes = null  → mantém o estoque atual como ponto de partida;
 * - novoTapetes = número → começa com o estoque novo informado (o velho é descartado).
 * Preço do m² e alerta de estoque baixo são mantidos.
 */
export async function limparHistorico(novoTapetes, obs) {
  const s = ler();
  if (!s.estoque) throw new Error('Cadastre o estoque inicial primeiro.');
  const inicio = novoTapetes == null ? s.estoque.saldo_tapetes : novoTapetes;
  if (!Number.isInteger(inicio) || inicio < 0) throw new Error('Quantidade inválida.');
  const agora = new Date();
  const n = { estoque: { ...s.estoque, saldo_tapetes: 0, iniciado_em: agora.toISOString() }, movs: [], proximo: 1 };
  const texto = obs?.trim() || (novoTapetes == null ? 'Histórico apagado — estoque mantido' : 'Novo estoque — histórico anterior apagado');
  const m = movimentar(n, 'inicial', inicio, 0, texto, { data_ref: `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}-${String(agora.getDate()).padStart(2, '0')}` });
  gravar(n);
  return copia(m);
}

/** Apaga todos os dados deste aparelho. */
export function apagarTudo() { localStorage.removeItem(CHAVE); }

// Lembrete de backup
const CHAVE_BACKUP = 'horto.ultimoBackup';
export const marcarBackup = () => localStorage.setItem(CHAVE_BACKUP, new Date().toISOString());
export const ultimoBackup = () => localStorage.getItem(CHAVE_BACKUP);
/** Dias desde o último backup (null se nunca fez). */
export function diasSemBackup() {
  const u = ultimoBackup();
  return u ? Math.floor((Date.now() - new Date(u).getTime()) / 86400000) : null;
}

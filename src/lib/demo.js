// MODO DEMONSTRAÇÃO — imita as funções do banco (supabase/schema.sql) dentro
// do navegador, só para experimentar o app sem configurar o Supabase.
// Os dados de demonstração ficam apenas neste aparelho e NÃO são o banco real.
import { valorCentavos } from './calc.js';

const CHAVE = 'horto.demo.dados';
const ler = () => JSON.parse(localStorage.getItem(CHAVE) || 'null') || { estoque: null, movs: [], proximo: 1 };
const gravar = (s) => localStorage.setItem(CHAVE, JSON.stringify(s));
export const limparDemo = () => localStorage.removeItem(CHAVE);
const atraso = () => new Promise((r) => setTimeout(r, 120));

function movimentar(s, tipo, tapetes, valor, obs, extra = {}) {
  if (!s.estoque) throw new Error('Cadastre o estoque inicial primeiro.');
  const ant = s.estoque.saldo_tapetes;
  if (ant + tapetes < 0) throw new Error(`Estoque insuficiente: há apenas ${(ant / 4).toLocaleString('pt-BR')} m² (${ant} tapetes).`);
  const m = {
    id: s.proximo++, user_id: 'demo', tipo, tapetes, valor_centavos: valor || 0,
    preco_m2_centavos: tipo === 'saida' ? s.estoque.preco_m2_centavos : null,
    saldo_anterior: ant, saldo_apos: ant + tapetes, observacao: obs?.trim() || null,
    data_ref: null, estorno_de: null, estornado_por: null, criado_em: new Date().toISOString(), ...extra,
  };
  s.estoque.saldo_tapetes += tapetes;
  s.estoque.atualizado_em = m.criado_em;
  s.movs.push(m);
  return m;
}
const op = (fn) => async (...a) => { await atraso(); const s = ler(); const r = fn(s, ...a); gravar(s); return structuredClone(r); };

export const demo = {
  iniciarEstoque: op((s, tapetes, data, obs) => {
    if (s.estoque) throw new Error('O estoque inicial já foi cadastrado. Use "Ajustar estoque".');
    s.estoque = { user_id: 'demo', saldo_tapetes: 0, preco_m2_centavos: 1490, alerta_minimo_tapetes: 0, iniciado_em: new Date().toISOString() };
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
    s.estoque.preco_m2_centavos = preco;
    s.estoque.alerta_minimo_tapetes = Math.max(alerta || 0, 0);
    return s.estoque;
  }),
  lerEstoque: op((s) => s.estoque),
  listar: op((s, { de, ate, tipo, limite } = {}) => {
    let r = s.movs.filter((m) => (!de || new Date(m.criado_em) >= de) && (!ate || new Date(m.criado_em) < ate) && (!tipo || m.tipo === tipo));
    r = r.sort((a, b) => b.criado_em.localeCompare(a.criado_em) || b.id - a.id);
    return limite ? r.slice(0, limite) : r;
  }),
};

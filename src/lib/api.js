import { supabase, lerConexao } from './supabase.js';
import { demo } from './demo.js';
import { limitesDia, limitesMes } from './calc.js';

// Traduz erros do Postgres/Supabase em mensagens amigáveis.
function erro(e) {
  const msg = e?.message || String(e);
  if (/Failed to fetch|NetworkError|network/i.test(msg)) return new Error('Sem conexão com a internet. Nada foi salvo — tente novamente.');
  if (/JWT|not authenticated|Não autenticado/i.test(msg)) return new Error('Sua sessão expirou. Entre novamente.');
  return new Error(msg);
}
const emDemo = () => lerConexao()?.origem === 'demo';
async function rpc(nome, args) {
  const { data, error } = await supabase().rpc(nome, args);
  if (error) throw erro(error);
  return data;
}

export const iniciarEstoque = (tapetes, data, obs) => emDemo() ? demo.iniciarEstoque(tapetes, data, obs) : rpc('iniciar_estoque', { p_tapetes: tapetes, p_data: data, p_obs: obs || null });
export const registrarSaida = (tapetes, obs) => emDemo() ? demo.registrarSaida(tapetes, obs) : rpc('registrar_saida', { p_tapetes: tapetes, p_obs: obs || null });
export const registrarEntrada = (tapetes, obs) => emDemo() ? demo.registrarEntrada(tapetes, obs) : rpc('registrar_entrada', { p_tapetes: tapetes, p_obs: obs || null });
export const ajustarEstoque = (tapetesReal, justificativa, data) => emDemo() ? demo.ajustarEstoque(tapetesReal, justificativa, data) :
  rpc('ajustar_estoque', { p_tapetes_real: tapetesReal, p_justificativa: justificativa, p_data: data });
export const estornar = (id, motivo) => emDemo() ? demo.estornar(id, motivo) : rpc('estornar_movimentacao', { p_id: id, p_motivo: motivo });
export const salvarConfig = (precoCentavos, alertaTapetes) => emDemo() ? demo.salvarConfig(precoCentavos, alertaTapetes) :
  rpc('salvar_config', { p_preco_m2_centavos: precoCentavos, p_alerta_minimo_tapetes: alertaTapetes });

export async function lerEstoque() {
  if (emDemo()) return demo.lerEstoque();
  const { data, error } = await supabase().from('estoque').select('*').maybeSingle();
  if (error) throw erro(error);
  return data;
}

/** Busca movimentações (paginando de 1000 em 1000) entre dois instantes. */
export async function listarMovimentacoes({ de, ate, tipo } = {}) {
  if (emDemo()) return demo.listar({ de, ate, tipo });
  const todas = [];
  for (let inicio = 0; ; inicio += 1000) {
    let q = supabase().from('movimentacoes').select('*')
      .order('criado_em', { ascending: false }).order('id', { ascending: false })
      .range(inicio, inicio + 999);
    if (de) q = q.gte('criado_em', de.toISOString());
    if (ate) q = q.lt('criado_em', ate.toISOString());
    if (tipo) q = q.eq('tipo', tipo);
    const { data, error } = await q;
    if (error) throw erro(error);
    todas.push(...data);
    if (data.length < 1000) return todas;
  }
}

/** Saldo de estoque no final de um instante (última movimentação antes dele). */
export async function saldoAte(instante) {
  if (emDemo()) return (await demo.listar({ ate: instante, limite: 1 }))[0]?.saldo_apos ?? null;
  const { data, error } = await supabase().from('movimentacoes').select('saldo_apos')
    .lt('criado_em', instante.toISOString())
    .order('criado_em', { ascending: false }).order('id', { ascending: false }).limit(1);
  if (error) throw erro(error);
  return data[0]?.saldo_apos ?? null;
}

export async function dadosDoDia(dia) {
  const [ini, fim] = limitesDia(dia);
  const [movs, saldoFinal] = await Promise.all([listarMovimentacoes({ de: ini, ate: fim }), saldoAte(fim)]);
  return { movs, saldoFinal };
}

export async function dadosDoMes(mes) {
  const [ini, fim] = limitesMes(mes);
  const [movs, saldoFinal] = await Promise.all([listarMovimentacoes({ de: ini, ate: fim }), saldoAte(fim)]);
  return { movs, saldoFinal };
}

export async function ultimasMovimentacoes(n = 6) {
  if (emDemo()) return demo.listar({ limite: n });
  const { data, error } = await supabase().from('movimentacoes').select('*')
    .order('criado_em', { ascending: false }).order('id', { ascending: false }).limit(n);
  if (error) throw erro(error);
  return data;
}

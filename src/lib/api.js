// Todas as operações do app. Os dados ficam salvos no próprio celular (lib/local.js).
import { local } from './local.js';
import { limitesDia, limitesMes } from './calc.js';

export const iniciarEstoque = (tapetes, data, obs) => local.iniciarEstoque(tapetes, data, obs);
export const registrarSaida = (tapetes, obs) => local.registrarSaida(tapetes, obs);
export const registrarEntrada = (tapetes, obs) => local.registrarEntrada(tapetes, obs);
export const ajustarEstoque = (tapetesReal, justificativa, data) => local.ajustarEstoque(tapetesReal, justificativa, data);
export const estornar = (id, motivo) => local.estornar(id, motivo);
export const salvarConfig = (precoCentavos, alertaTapetes) => local.salvarConfig(precoCentavos, alertaTapetes);
export const lerEstoque = () => local.lerEstoque();

/** Movimentações entre dois instantes (mais recentes primeiro). */
export const listarMovimentacoes = ({ de, ate, tipo } = {}) => local.listar({ de, ate, tipo });

/** Saldo de estoque no final de um instante (última movimentação antes dele). */
export async function saldoAte(instante) {
  return (await local.listar({ ate: instante, limite: 1 }))[0]?.saldo_apos ?? null;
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

export const ultimasMovimentacoes = (n = 6) => local.listar({ limite: n });

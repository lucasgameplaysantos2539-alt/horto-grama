// Agregações puras dos relatórios (testáveis sem banco).
import { hojeISO, diasNoMes, mesISO } from './calc.js';

/** Uma saída conta como venda enquanto não for estornada. */
export const vendaValida = (m) => m.tipo === 'saida' && !m.estornado_por;

export function resumoVendas(movs) {
  const vendas = movs.filter(vendaValida);
  const tapetes = vendas.reduce((s, m) => s + Math.abs(m.tapetes), 0);
  const valor = vendas.reduce((s, m) => s + Number(m.valor_centavos), 0);
  return { tapetes, valor, quantidade: vendas.length };
}

export function relatorioDiario(dia, movs, saldoFinal) {
  const r = resumoVendas(movs);
  return {
    dia,
    tapetes: r.tapetes,
    valor: r.valor,
    vendas: r.quantidade,
    movimentacoes: movs.length,
    entradas: movs.filter((m) => m.tipo === 'entrada' && !m.estornado_por).reduce((s, m) => s + m.tapetes, 0),
    estornos: movs.filter((m) => m.tipo === 'estorno').length,
    saldoFinal,
  };
}

export function relatorioMensal(mes, movs, saldoAtual, hoje = new Date()) {
  const porDia = new Map();
  for (const m of movs.filter(vendaValida)) {
    const dia = hojeISO(new Date(m.criado_em));
    const d = porDia.get(dia) || { dia, tapetes: 0, valor: 0, vendas: 0 };
    d.tapetes += Math.abs(m.tapetes);
    d.valor += Number(m.valor_centavos);
    d.vendas += 1;
    porDia.set(dia, d);
  }
  const dias = [...porDia.values()].sort((a, b) => a.dia.localeCompare(b.dia));
  const total = resumoVendas(movs);
  // Média por dia corrido: mês inteiro se já passou, até hoje se for o mês atual.
  const diasConsiderados = mes === mesISO(hoje) ? hoje.getDate() : diasNoMes(mes);
  return {
    mes,
    tapetes: total.tapetes,
    valor: total.valor,
    vendas: total.quantidade,
    diasComVenda: dias.length,
    diasConsiderados,
    mediaDiariaTapetes: diasConsiderados ? total.tapetes / diasConsiderados : 0,
    mediaDiariaValor: diasConsiderados ? Math.round(total.valor / diasConsiderados) : 0,
    maioresDias: [...dias].sort((a, b) => b.tapetes - a.tapetes || a.dia.localeCompare(b.dia)).slice(0, 5),
    dias,
    saldoAtual,
  };
}

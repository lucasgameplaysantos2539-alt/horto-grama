import { describe, it, expect } from 'vitest';
import { m2ParaTapetes, valorCentavos, parseNumero, formatarMoeda, formatarM2 } from '../src/lib/calc.js';
import { relatorioDiario, relatorioMensal } from '../src/lib/reports.js';

const reais = (c) => formatarMoeda(c).replace(/\s/g, ' ');

describe('Regras comerciais', () => {
  it('converte m² em tapetes (1 m² = 4 tapetes)', () => {
    expect(m2ParaTapetes(500)).toBe(2000);
    expect(m2ParaTapetes(100)).toBe(400);
    expect(m2ParaTapetes(7)).toBe(28);
    expect(m2ParaTapetes(0.25)).toBe(1);
    expect(m2ParaTapetes(2.5)).toBe(10);
    expect(() => m2ParaTapetes(1.1)).toThrow(/0,25/);
  });

  it('calcula o valor pelo m² e arredonda para 2 casas', () => {
    expect(valorCentavos(m2ParaTapetes(7))).toBe(10430); // R$ 104,30
    expect(valorCentavos(m2ParaTapetes(5))).toBe(7450); // R$ 74,50
    expect(valorCentavos(m2ParaTapetes(3))).toBe(4470); // R$ 44,70
    expect(valorCentavos(m2ParaTapetes(1))).toBe(1490); // R$ 14,90 — não confundir com o tapete
    expect(valorCentavos(1)).toBe(373); // 1 tapete = R$ 3,725 -> R$ 3,73
    expect(valorCentavos(3)).toBe(1118); // 0,75 m² = 11,175 -> 11,18
    expect(reais(10430)).toBe('R$ 104,30');
  });

  it('entende números no formato brasileiro', () => {
    expect(parseNumero('7')).toBe(7);
    expect(parseNumero('7,5')).toBe(7.5);
    expect(parseNumero('1.234,25')).toBe(1234.25);
    expect(parseNumero('7.5')).toBe(7.5);
    expect(parseNumero('abc')).toBeNaN();
    expect(formatarM2(10)).toBe('2,5 m²');
  });
});

describe('Testes obrigatórios — estoque inicial 100 m²', () => {
  // Simula as movimentações exatamente como o banco as grava.
  let saldo = m2ParaTapetes(100);
  let id = 1;
  const movs = [{ id: id++, tipo: 'inicial', tapetes: saldo, valor_centavos: 0, saldo_apos: saldo, criado_em: '2026-12-14T11:00:00Z' }];
  const vender = (m2, hora) => {
    const t = m2ParaTapetes(m2);
    if (t > saldo) throw new Error('Estoque insuficiente');
    saldo -= t;
    const m = { id: id++, tipo: 'saida', tapetes: -t, valor_centavos: valorCentavos(t), saldo_apos: saldo, criado_em: `2026-12-14T${hora}:00Z` };
    movs.unshift(m);
    return m;
  };

  it('venda 1: 5 m²', () => {
    const v = vender(5, '12:00');
    expect(-v.tapetes).toBe(20);
    expect(v.valor_centavos).toBe(7450);
    expect(saldo).toBe(380);
  });
  it('venda 2: 3 m²', () => {
    const v = vender(3, '13:00');
    expect(-v.tapetes).toBe(12);
    expect(v.valor_centavos).toBe(4470);
    expect(saldo).toBe(368);
  });
  it('venda 3: 7 m²', () => {
    const v = vender(7, '14:00');
    expect(-v.tapetes).toBe(28);
    expect(v.valor_centavos).toBe(10430);
    expect(saldo).toBe(340); // 85 m²
  });
  it('bloqueia venda maior que o estoque', () => {
    expect(() => vender(85.25, '15:00')).toThrow(/insuficiente/);
    expect(saldo).toBe(340);
  });
  it('relatório diário soma 15 m², 60 tapetes, R$ 223,50 e estoque final 85 m²', () => {
    const r = relatorioDiario('2026-12-14', movs, saldo);
    expect(r.tapetes).toBe(60);
    expect(r.valor).toBe(22350);
    expect(r.vendas).toBe(3);
    expect(r.movimentacoes).toBe(4);
    expect(r.saldoFinal).toBe(340);
  });
  it('venda estornada sai dos totais do relatório', () => {
    const lista = movs.map((m) => (m.id === 2 ? { ...m, estornado_por: 99 } : m));
    const r = relatorioDiario('2026-12-14', lista, saldo);
    expect(r.tapetes).toBe(40);
    expect(r.valor).toBe(14900);
  });
  it('relatório mensal: totais, média diária e ranking de dias', () => {
    const r = relatorioMensal('2026-12', movs, saldo, new Date(2026, 11, 14, 18));
    expect(r.tapetes).toBe(60);
    expect(r.valor).toBe(22350);
    expect(r.diasConsiderados).toBe(14);
    expect(r.mediaDiariaValor).toBe(Math.round(22350 / 14));
    expect(r.maioresDias[0].tapetes).toBe(60);
    expect(r.saldoAtual).toBe(340);
  });
});

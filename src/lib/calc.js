// Regras comerciais. Todo cálculo interno usa TAPETES (inteiros) e CENTAVOS (inteiros),
// evitando erros de ponto flutuante. 1 m² = 4 tapetes.
export const TAPETES_POR_M2 = 4;
export const PRECO_M2_PADRAO_CENTAVOS = 1490; // R$ 14,90 por m²

/** m² -> tapetes (inteiro). Lança erro se não for múltiplo de 0,25 m² (1 tapete). */
export function m2ParaTapetes(m2) {
  const t = Number(m2) * TAPETES_POR_M2;
  const r = Math.round(t);
  if (!Number.isFinite(t) || Math.abs(t - r) > 1e-9) {
    throw new Error('A quantidade deve ser múltipla de 0,25 m² (1 tapete).');
  }
  return r;
}

export const tapetesParaM2 = (tapetes) => tapetes / TAPETES_POR_M2;

/**
 * Valor da venda em centavos, calculado sobre os m² (tapetes / 4 × preço do m²)
 * e arredondado para 2 casas decimais (meio para cima).
 * Ex.: 7 m² -> 28 tapetes -> 28 × 1490 / 4 = 10430 centavos = R$ 104,30.
 */
export function valorCentavos(tapetes, precoM2Centavos = PRECO_M2_PADRAO_CENTAVOS) {
  const bruto = (Math.abs(tapetes) * precoM2Centavos) / TAPETES_POR_M2;
  return Math.sign(tapetes) * Math.round(bruto);
}

/** Aceita "7", "7,5", "1.234,25", "7.5". Retorna número ou NaN. */
export function parseNumero(texto) {
  if (typeof texto === 'number') return texto;
  let s = String(texto ?? '').trim().replace(/\s/g, '');
  if (!s) return NaN;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const formatarMoeda = (centavos) => brl.format((centavos || 0) / 100);

export const formatarM2 = (tapetes, comUnidade = true) =>
  tapetesParaM2(tapetes || 0).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + (comUnidade ? ' m²' : '');

export const formatarTapetes = (tapetes, comUnidade = true) =>
  (tapetes || 0).toLocaleString('pt-BR') + (comUnidade ? (Math.abs(tapetes) === 1 ? ' tapete' : ' tapetes') : '');

// ---------- Datas (horário local do aparelho) ----------
const pad = (n) => String(n).padStart(2, '0');
export const hojeISO = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const mesISO = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;

/** Início e fim (exclusivo) de um dia local "AAAA-MM-DD", como objetos Date. */
export function limitesDia(diaISO) {
  const [a, m, d] = diaISO.split('-').map(Number);
  return [new Date(a, m - 1, d), new Date(a, m - 1, d + 1)];
}
export function limitesMes(mes) {
  const [a, m] = mes.split('-').map(Number);
  return [new Date(a, m - 1, 1), new Date(a, m, 1)];
}
export const diasNoMes = (mes) => { const [a, m] = mes.split('-').map(Number); return new Date(a, m, 0).getDate(); };

export const formatarData = (iso) => {
  const [a, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
};
export const formatarDataHora = (ts) =>
  new Date(ts).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
export const nomeMes = (mes) => {
  const [a, m] = mes.split('-').map(Number);
  const s = new Date(a, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

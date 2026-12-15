// Exportações: PDF (jsPDF), Excel (ExcelJS), backup JSON e CSV.
// Bibliotecas carregadas sob demanda para o app abrir rápido.
import { formatarData, formatarDataHora, formatarMoeda, formatarM2, nomeMes, tapetesParaM2 } from './calc.js';

const ROTULO = { inicial: 'Estoque inicial', entrada: 'Entrada', saida: 'Saída', ajuste: 'Ajuste', estorno: 'Estorno' };
const VERDE = [46, 125, 50];

function baixar(blob, nome) {
  // Dentro do APK Android não existe "download": entrega o arquivo para o app abrir/compartilhar.
  if (window.Android?.salvarArquivo) {
    const leitor = new FileReader();
    leitor.onload = () => window.Android.salvarArquivo(nome, String(leitor.result).split(',')[1], blob.type || 'application/octet-stream');
    leitor.readAsDataURL(blob);
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: nome });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

async function novoPdf(titulo, subtitulo) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  doc.setFillColor(...VERDE); doc.rect(0, 0, 210, 24, 'F');
  doc.setTextColor(255); doc.setFontSize(16); doc.text(titulo, 14, 12);
  doc.setFontSize(10); doc.text(subtitulo, 14, 19);
  doc.setTextColor(30);
  doc.setFontSize(8); doc.text(`Gerado em ${formatarDataHora(new Date())}`, 196, 19, { align: 'right' });
  return { doc, autoTable };
}
const estiloTabela = { headStyles: { fillColor: VERDE }, styles: { fontSize: 9 }, margin: { left: 14, right: 14 } };

function linhasMov(movs) {
  return movs.slice().reverse().map((m) => [
    formatarDataHora(m.criado_em), `#${m.id}`, ROTULO[m.tipo] + (m.estornado_por ? ' (estornada)' : ''),
    formatarM2(m.tapetes), String(m.tapetes), Number(m.valor_centavos) ? formatarMoeda(Number(m.valor_centavos)) : '',
    formatarM2(m.saldo_apos), m.observacao || '',
  ]);
}
const CAB_MOV = ['Data/hora', 'Nº', 'Tipo', 'Qtd (m²)', 'Tapetes', 'Valor', 'Saldo após', 'Observação'];

export async function pdfDiario(r, movs) {
  const { doc, autoTable } = await novoPdf('Relatório diário — Grama', formatarData(r.dia));
  autoTable(doc, {
    ...estiloTabela, startY: 30, theme: 'grid',
    body: [
      ['Saída total (m²)', formatarM2(r.tapetes)], ['Saída total (tapetes)', String(r.tapetes)],
      ['Valor correspondente', formatarMoeda(r.valor)], ['Vendas', String(r.vendas)],
      ['Movimentações no dia', String(r.movimentacoes)],
      ['Estoque ao final do dia', r.saldoFinal == null ? '—' : `${formatarM2(r.saldoFinal)} (${r.saldoFinal} tapetes)`],
    ],
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 70 } },
  });
  if (movs.length) autoTable(doc, { ...estiloTabela, startY: doc.lastAutoTable.finalY + 8, head: [CAB_MOV], body: linhasMov(movs) });
  baixar(doc.output('blob'), `relatorio-diario-${r.dia}.pdf`);
}

export async function pdfMensal(r, movs) {
  const { doc, autoTable } = await novoPdf('Relatório mensal — Grama', nomeMes(r.mes));
  autoTable(doc, {
    ...estiloTabela, startY: 30, theme: 'grid',
    body: [
      ['Total vendido (m²)', formatarM2(r.tapetes)], ['Total vendido (tapetes)', String(r.tapetes)],
      ['Valor total', formatarMoeda(r.valor)], ['Número de vendas', String(r.vendas)],
      [`Média diária (${r.diasConsiderados} dias)`, `${formatarM2(r.mediaDiariaTapetes)} · ${formatarMoeda(r.mediaDiariaValor)}`],
      ['Dias com venda', String(r.diasComVenda)],
      ['Estoque atual', `${formatarM2(r.saldoAtual)} (${r.saldoAtual} tapetes)`],
    ],
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 70 } },
  });
  if (r.maioresDias.length) {
    autoTable(doc, {
      ...estiloTabela, startY: doc.lastAutoTable.finalY + 8,
      head: [['Dias com maior movimentação', 'm²', 'Tapetes', 'Valor', 'Vendas']],
      body: r.maioresDias.map((d) => [formatarData(d.dia), formatarM2(d.tapetes), d.tapetes, formatarMoeda(d.valor), d.vendas]),
    });
  }
  if (r.dias.length) {
    autoTable(doc, {
      ...estiloTabela, startY: doc.lastAutoTable.finalY + 8,
      head: [['Dia', 'm²', 'Tapetes', 'Valor', 'Vendas']],
      body: r.dias.map((d) => [formatarData(d.dia), formatarM2(d.tapetes), d.tapetes, formatarMoeda(d.valor), d.vendas]),
      foot: [['Total', formatarM2(r.tapetes), r.tapetes, formatarMoeda(r.valor), r.vendas]],
      footStyles: { fillColor: [232, 245, 233], textColor: 30 },
    });
  }
  if (movs.length) {
    doc.addPage();
    doc.setFontSize(12); doc.text('Movimentações do mês', 14, 16);
    autoTable(doc, { ...estiloTabela, startY: 20, head: [CAB_MOV], body: linhasMov(movs), styles: { fontSize: 7.5 } });
  }
  baixar(doc.output('blob'), `relatorio-mensal-${r.mes}.pdf`);
}

async function novaPlanilha() {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Horto · Grama';
  wb.created = new Date();
  return wb;
}
const MOEDA = '"R$" #,##0.00';
function cabecalho(ws) {
  ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2E7D32' } };
  ws.views = [{ state: 'frozen', ySplit: 1 }];
}
function abaMovimentacoes(wb, movs, nome = 'Movimentações') {
  const ws = wb.addWorksheet(nome);
  ws.columns = [
    { header: 'Nº', key: 'id', width: 8 }, { header: 'Data/hora', key: 'data', width: 18, style: { numFmt: 'dd/mm/yyyy hh:mm' } },
    { header: 'Tipo', key: 'tipo', width: 16 }, { header: 'm²', key: 'm2', width: 10, style: { numFmt: '#,##0.00' } },
    { header: 'Tapetes', key: 'tapetes', width: 10 }, { header: 'Valor', key: 'valor', width: 13, style: { numFmt: MOEDA } },
    { header: 'Saldo anterior (m²)', key: 'ant', width: 18, style: { numFmt: '#,##0.00' } },
    { header: 'Saldo após (m²)', key: 'apos', width: 16, style: { numFmt: '#,##0.00' } },
    { header: 'Estornado por', key: 'estornado_por', width: 14 }, { header: 'Estorno de', key: 'estorno_de', width: 12 },
    { header: 'Data ref.', key: 'data_ref', width: 12 }, { header: 'Observação', key: 'obs', width: 40 },
  ];
  for (const m of movs.slice().reverse()) {
    const d = new Date(m.criado_em);
    ws.addRow({
      id: m.id, data: new Date(d.getTime() - d.getTimezoneOffset() * 60000), tipo: ROTULO[m.tipo],
      m2: tapetesParaM2(m.tapetes), tapetes: m.tapetes, valor: Number(m.valor_centavos) / 100,
      ant: tapetesParaM2(m.saldo_anterior), apos: tapetesParaM2(m.saldo_apos),
      estornado_por: m.estornado_por ?? '', estorno_de: m.estorno_de ?? '', data_ref: m.data_ref ? formatarData(m.data_ref) : '', obs: m.observacao || '',
    });
  }
  cabecalho(ws);
  ws.autoFilter = { from: 'A1', to: 'L1' };
  return ws;
}
async function salvarPlanilha(wb, nome) {
  const buf = await wb.xlsx.writeBuffer();
  baixar(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), nome);
}

export async function excelMensal(r, movs) {
  const wb = await novaPlanilha();
  const res = wb.addWorksheet('Resumo');
  res.columns = [{ header: 'Relatório mensal — ' + nomeMes(r.mes), key: 'a', width: 34 }, { header: '', key: 'b', width: 22 }];
  [
    ['Total vendido (m²)', tapetesParaM2(r.tapetes)], ['Total vendido (tapetes)', r.tapetes],
    ['Valor total', r.valor / 100], ['Número de vendas', r.vendas],
    [`Média diária m² (${r.diasConsiderados} dias)`, tapetesParaM2(r.mediaDiariaTapetes)], ['Média diária valor', r.mediaDiariaValor / 100],
    ['Dias com venda', r.diasComVenda], ['Estoque atual (m²)', tapetesParaM2(r.saldoAtual)], ['Estoque atual (tapetes)', r.saldoAtual],
  ].forEach(([a, b]) => res.addRow({ a, b }));
  [4, 7].forEach((i) => { res.getCell(`B${i}`).numFmt = MOEDA; });
  cabecalho(res);

  const dias = wb.addWorksheet('Por dia');
  dias.columns = [
    { header: 'Dia', key: 'dia', width: 12 }, { header: 'm²', key: 'm2', width: 10, style: { numFmt: '#,##0.00' } },
    { header: 'Tapetes', key: 't', width: 10 }, { header: 'Valor', key: 'v', width: 14, style: { numFmt: MOEDA } }, { header: 'Vendas', key: 'n', width: 9 },
  ];
  r.dias.forEach((d) => dias.addRow({ dia: formatarData(d.dia), m2: tapetesParaM2(d.tapetes), t: d.tapetes, v: d.valor / 100, n: d.vendas }));
  const fim = r.dias.length + 1;
  const total = dias.addRow({ dia: 'Total', m2: { formula: `SUM(B2:B${fim})` }, t: { formula: `SUM(C2:C${fim})` }, v: { formula: `SUM(D2:D${fim})` }, n: { formula: `SUM(E2:E${fim})` } });
  total.font = { bold: true };
  cabecalho(dias);

  abaMovimentacoes(wb, movs);
  await salvarPlanilha(wb, `relatorio-mensal-${r.mes}.xlsx`);
}

export async function excelMovimentacoes(movs, nome) {
  const wb = await novaPlanilha();
  abaMovimentacoes(wb, movs);
  await salvarPlanilha(wb, nome);
}

export function backupJson(estoque, movs) {
  const dados = { app: 'horto-grama', versao: 1, gerado_em: new Date().toISOString(), estoque, movimentacoes: movs.slice().reverse() };
  baixar(new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' }), `backup-horto-${new Date().toISOString().slice(0, 10)}.json`);
}

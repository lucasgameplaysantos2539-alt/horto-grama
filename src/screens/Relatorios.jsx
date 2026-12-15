import { useEffect, useState } from 'react';
import { dadosDoDia, dadosDoMes } from '../lib/api.js';
import { relatorioDiario, relatorioMensal } from '../lib/reports.js';
import { formatarData, formatarM2, formatarMoeda, formatarTapetes, hojeISO, mesISO, nomeMes } from '../lib/calc.js';
import { Botao, Cartao, Topo } from '../ui.jsx';
import Movimento from './Movimento.jsx';
import { compartilhar } from './Saida.jsx';

const mudarDia = (dia, n) => { const [a, m, d] = dia.split('-').map(Number); return hojeISO(new Date(a, m - 1, d + n)); };
const mudarMes = (mes, n) => { const [a, m] = mes.split('-').map(Number); return mesISO(new Date(a, m - 1 + n, 1)); };

export default function Relatorios({ estoque, avisar, voltar }) {
  const [aba, setAba] = useState('dia');
  return (
    <>
      <Topo titulo="Relatórios" voltar={voltar} />
      <div className="abas">
        <button className={aba === 'dia' ? 'ativo' : ''} onClick={() => setAba('dia')}>Diário</button>
        <button className={aba === 'mes' ? 'ativo' : ''} onClick={() => setAba('mes')}>Mensal</button>
      </div>
      <main className="conteudo">
        {aba === 'dia' ? <Diario avisar={avisar} /> : <Mensal estoque={estoque} avisar={avisar} />}
      </main>
    </>
  );
}

function useDados(carregar, chave) {
  const [estado, setEstado] = useState({ carregando: true });
  useEffect(() => {
    let vivo = true;
    setEstado({ carregando: true });
    carregar(chave).then((d) => vivo && setEstado({ dados: d }), (e) => vivo && setEstado({ erro: e.message }));
    return () => { vivo = false; };
  }, [chave]); // eslint-disable-line react-hooks/exhaustive-deps
  return estado;
}

function Diario({ avisar }) {
  const [dia, setDia] = useState(hojeISO());
  const { dados, erro, carregando } = useDados(dadosDoDia, dia);
  const r = dados && relatorioDiario(dia, dados.movs, dados.saldoFinal);
  const ehHoje = dia >= hojeISO();
  const [exportando, setExportando] = useState(false);

  const texto = r && `🌱 Relatório de grama — ${formatarData(dia)}\nSaída: ${formatarM2(r.tapetes)} (${formatarTapetes(r.tapetes)})\nValor: ${formatarMoeda(r.valor)}\nVendas: ${r.vendas} · Movimentações: ${r.movimentacoes}\nEstoque no fim do dia: ${r.saldoFinal == null ? '—' : formatarM2(r.saldoFinal)}`;

  return (
    <>
      <div className="navegador-data">
        <button onClick={() => setDia(mudarDia(dia, -1))} aria-label="Dia anterior">‹</button>
        <input type="date" value={dia} max={hojeISO()} onChange={(e) => e.target.value && setDia(e.target.value)} />
        <button onClick={() => setDia(mudarDia(dia, 1))} disabled={ehHoje} aria-label="Próximo dia">›</button>
      </div>
      {carregando && <div className="centro"><span className="spinner grande" /></div>}
      {erro && <p className="erro">{erro}</p>}
      {r && (
        <>
          <div className="grade">
            <Cartao rotulo="Saída (m²)" valor={formatarM2(r.tapetes)} />
            <Cartao rotulo="Tapetes" valor={formatarTapetes(r.tapetes, false)} />
            <Cartao rotulo="Valor correspondente" valor={formatarMoeda(r.valor)} destaque />
            <Cartao rotulo="Movimentações" valor={r.movimentacoes} sub={`${r.vendas} vendas${r.estornos ? ` · ${r.estornos} estornos` : ''}`} />
          </div>
          <div className="info-card">
            <span>Estoque restante ao final do dia</span>
            <strong>{r.saldoFinal == null ? '—' : formatarM2(r.saldoFinal)}</strong>
            {r.saldoFinal != null && <small>{formatarTapetes(r.saldoFinal)}{ehHoje ? ' (até agora)' : ''}</small>}
          </div>
          <div className="botoes-linha">
            <Botao variante="secundario" carregando={exportando} onClick={async () => {
              setExportando(true);
              try { const { pdfDiario } = await import('../lib/export.js'); await pdfDiario(r, dados.movs); } catch (e) { avisar(e.message, { tipo: 'erro' }); }
              setExportando(false);
            }}>📄 PDF</Botao>
            <Botao variante="secundario" onClick={() => compartilhar(texto, avisar)}>📤 Compartilhar</Botao>
          </div>
          <h3 className="secao">Movimentações do dia</h3>
          {dados.movs.length === 0 ? <p className="vazio">Nenhuma movimentação neste dia.</p>
            : <ul className="lista">{dados.movs.map((m) => <Movimento key={m.id} m={m} />)}</ul>}
        </>
      )}
    </>
  );
}

function Mensal({ estoque, avisar }) {
  const [mes, setMes] = useState(mesISO());
  const { dados, erro, carregando } = useDados(dadosDoMes, mes);
  const r = dados && relatorioMensal(mes, dados.movs, estoque.saldo_tapetes);
  const [exportando, setExportando] = useState('');
  const maxDia = r ? Math.max(1, ...r.dias.map((d) => d.tapetes)) : 1;

  const exportar = async (tipo) => {
    setExportando(tipo);
    try {
      const ex = await import('../lib/export.js');
      await (tipo === 'pdf' ? ex.pdfMensal(r, dados.movs) : ex.excelMensal(r, dados.movs));
    } catch (e) { avisar(e.message, { tipo: 'erro' }); }
    setExportando('');
  };

  return (
    <>
      <div className="navegador-data">
        <button onClick={() => setMes(mudarMes(mes, -1))} aria-label="Mês anterior">‹</button>
        <input type="month" value={mes} max={mesISO()} onChange={(e) => e.target.value && setMes(e.target.value)} />
        <button onClick={() => setMes(mudarMes(mes, 1))} disabled={mes >= mesISO()} aria-label="Próximo mês">›</button>
      </div>
      <h2 className="titulo-mes">{nomeMes(mes)}</h2>
      {carregando && <div className="centro"><span className="spinner grande" /></div>}
      {erro && <p className="erro">{erro}</p>}
      {r && (
        <>
          <div className="grade">
            <Cartao rotulo="Total vendido" valor={formatarM2(r.tapetes)} sub={formatarTapetes(r.tapetes)} />
            <Cartao rotulo="Valor total" valor={formatarMoeda(r.valor)} sub={`${r.vendas} vendas`} destaque />
            <Cartao rotulo="Média diária" valor={formatarM2(r.mediaDiariaTapetes)} sub={`${formatarMoeda(r.mediaDiariaValor)}/dia · ${r.diasConsiderados} dias`} />
            <Cartao rotulo="Estoque atual" valor={formatarM2(r.saldoAtual)} sub={formatarTapetes(r.saldoAtual)} />
          </div>
          <div className="botoes-linha">
            <Botao variante="secundario" carregando={exportando === 'pdf'} onClick={() => exportar('pdf')}>📄 Exportar PDF</Botao>
            <Botao variante="secundario" carregando={exportando === 'xlsx'} onClick={() => exportar('xlsx')}>📗 Exportar Excel</Botao>
          </div>

          <h3 className="secao">Dias com maior movimentação</h3>
          {r.maioresDias.length === 0 ? <p className="vazio">Nenhuma venda neste mês.</p> : (
            <ol className="ranking">
              {r.maioresDias.map((d, i) => (
                <li key={d.dia}><span className="pos">{i + 1}º</span><span>{formatarData(d.dia)}</span><b>{formatarM2(d.tapetes)}</b><span>{formatarMoeda(d.valor)}</span></li>
              ))}
            </ol>
          )}

          {r.dias.length > 0 && (
            <>
              <h3 className="secao">Saída por dia</h3>
              <div className="barras">
                {r.dias.map((d) => (
                  <div key={d.dia} className="barra-linha">
                    <span>{d.dia.slice(8)}</span>
                    <div className="barra"><div style={{ width: `${(d.tapetes / maxDia) * 100}%` }} /></div>
                    <b>{formatarM2(d.tapetes)}</b>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}

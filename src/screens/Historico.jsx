import { useEffect, useState } from 'react';
import { listarMovimentacoes } from '../lib/api.js';
import { hojeISO, limitesDia } from '../lib/calc.js';
import { Botao, Campo, Topo, ROTULO_TIPO } from '../ui.jsx';
import Movimento, { useEstorno } from './Movimento.jsx';

const trintaDiasAtras = () => { const d = new Date(); d.setDate(d.getDate() - 30); return hojeISO(d); };
const POR_PAGINA = 50;

export default function Historico({ avisar, atualizar, voltar }) {
  const [de, setDe] = useState(trintaDiasAtras());
  const [ate, setAte] = useState(hojeISO());
  const [tipo, setTipo] = useState('');
  const [busca, setBusca] = useState('');
  const [movs, setMovs] = useState(null);
  const [erro, setErro] = useState('');
  const [limite, setLimite] = useState(POR_PAGINA);
  const [versao, setVersao] = useState(0);
  const [modal, abrirEstorno] = useEstorno({ avisar, atualizar, depois: () => setVersao((v) => v + 1) });

  useEffect(() => {
    let vivo = true;
    setMovs(null); setErro(''); setLimite(POR_PAGINA);
    listarMovimentacoes({ de: de ? limitesDia(de)[0] : undefined, ate: ate ? limitesDia(ate)[1] : undefined, tipo: tipo || undefined })
      .then((d) => vivo && setMovs(d), (e) => vivo && setErro(e.message));
    return () => { vivo = false; };
  }, [de, ate, tipo, versao]);

  const termo = busca.trim().toLowerCase();
  const filtradas = (movs || []).filter((m) => !termo || (m.observacao || '').toLowerCase().includes(termo) || `#${m.id}` === termo || String(m.id) === termo);

  return (
    <>
      <Topo titulo="Histórico" voltar={voltar} />
      <main className="conteudo">
        <div className="filtros">
          <Campo rotulo="De"><input type="date" value={de} max={ate || hojeISO()} onChange={(e) => setDe(e.target.value)} /></Campo>
          <Campo rotulo="Até"><input type="date" value={ate} min={de} max={hojeISO()} onChange={(e) => setAte(e.target.value)} /></Campo>
          <Campo rotulo="Tipo">
            <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
              <option value="">Todos</option>
              {Object.entries(ROTULO_TIPO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Campo>
          <Campo rotulo="Buscar observação ou nº"><input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Ex.: João, #12" /></Campo>
        </div>
        {erro && <p className="erro">{erro}</p>}
        {!movs && !erro && <div className="centro"><span className="spinner grande" /></div>}
        {movs && (
          <>
            <div className="linha-info">
              <span>{filtradas.length} movimentações</span>
              {filtradas.length > 0 && (
                <button className="mini" onClick={async () => {
                  const { excelMovimentacoes } = await import('../lib/export.js');
                  excelMovimentacoes(filtradas, `historico-${de || 'inicio'}-a-${ate || 'hoje'}.xlsx`);
                }}>📗 Excel</button>
              )}
            </div>
            {filtradas.length === 0 ? <p className="vazio">Nenhuma movimentação encontrada.</p> : (
              <ul className="lista">{filtradas.slice(0, limite).map((m) => <Movimento key={m.id} m={m} onEstornar={abrirEstorno} />)}</ul>
            )}
            {filtradas.length > limite && <Botao variante="secundario" onClick={() => setLimite(limite + POR_PAGINA)}>Mostrar mais</Botao>}
            <p className="texto-suave centro-texto">Registros nunca são apagados. Para corrigir um erro, use <b>Estornar</b>.</p>
          </>
        )}
      </main>
      {modal}
    </>
  );
}

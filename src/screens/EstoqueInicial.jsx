import { useState } from 'react';
import { iniciarEstoque } from '../lib/api.js';
import { hojeISO, formatarM2, formatarTapetes } from '../lib/calc.js';
import { Botao, Campo, CampoQuantidade, Topo } from '../ui.jsx';

export default function EstoqueInicial({ onPronto }) {
  const [q, setQ] = useState({ tapetes: null, erro: null });
  const [data, setData] = useState(hojeISO());
  const [obs, setObs] = useState('');
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);

  const salvar = async () => {
    if (q.tapetes == null) return setErro(q.erro || 'Informe a quantidade contada.');
    setCarregando(true); setErro('');
    try { await iniciarEstoque(q.tapetes, data, obs); await onPronto(); }
    catch (e) { setErro(e.message); setCarregando(false); }
  };

  return (
    <>
      <Topo titulo="Estoque inicial" />
      <main className="conteudo">
        <div className="boas-vindas-card">
          <h2>Bem-vindo! 🌱</h2>
          <p>Para começar, informe quanta grama existe hoje no horto. Esse valor será a base de todos os cálculos.</p>
        </div>
        <CampoQuantidade rotulo="Quantidade total disponível" atalhos={[100, 200, 500, 1000]} onChange={setQ} autoFocus />
        {q.tapetes != null && (
          <div className="previa"><span>Equivale a</span><strong>{formatarTapetes(q.tapetes)}</strong><span>{formatarM2(q.tapetes)}</span></div>
        )}
        {q.erro && <p className="erro">{q.erro}</p>}
        <Campo rotulo="Data da contagem"><input type="date" value={data} max={hojeISO()} onChange={(e) => setData(e.target.value)} /></Campo>
        <Campo rotulo="Observação (opcional)"><input value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ex.: contagem feita por João" /></Campo>
        {erro && <p className="erro">{erro}</p>}
        <Botao carregando={carregando} onClick={salvar} disabled={q.tapetes == null}>Salvar estoque inicial</Botao>
      </main>
    </>
  );
}

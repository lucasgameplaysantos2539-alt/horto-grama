import { useState } from 'react';
import { ajustarEstoque } from '../lib/api.js';
import { formatarM2, formatarTapetes, hojeISO } from '../lib/calc.js';
import { Botao, Campo, CampoQuantidade, Topo } from '../ui.jsx';

export default function Ajuste({ estoque, atualizar, avisar, voltar }) {
  const [q, setQ] = useState({ tapetes: null, erro: null });
  const [just, setJust] = useState('');
  const [data, setData] = useState(hojeISO());
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);
  const saldo = estoque.saldo_tapetes;
  const real = q.tapetes;
  const dif = real != null ? real - saldo : null;

  const salvar = async () => {
    if (real == null) return setErro(q.erro || 'Informe a quantidade encontrada.');
    if (just.trim().length < 3) return setErro('A justificativa é obrigatória.');
    setCarregando(true); setErro('');
    try {
      await ajustarEstoque(real, just.trim(), data);
      await atualizar();
      avisar(dif === 0 ? 'Conferência registrada: estoque confere.' : `Ajuste de ${dif > 0 ? '+' : '−'}${formatarM2(Math.abs(dif))} registrado.`, { tipo: 'ok' });
      voltar();
    } catch (e) { setErro(e.message); setCarregando(false); }
  };

  return (
    <>
      <Topo titulo="Ajustar estoque" voltar={voltar} />
      <main className="conteudo">
        <div className="info-card">
          <span>Saldo calculado pelo sistema</span>
          <strong>{formatarM2(saldo)}</strong>
          <small>{formatarTapetes(saldo)}</small>
        </div>
        <CampoQuantidade rotulo="Quantidade real encontrada no horto" atalhos={[]} onChange={(v) => { setQ(v); setErro(''); }} autoFocus />
        {q.erro && <p className="erro">{q.erro}</p>}
        {dif != null && (
          <div className={`diferenca ${dif > 0 ? 'pos' : dif < 0 ? 'neg' : 'zero'}`}>
            {dif === 0 ? '✓ Sem diferença — o estoque confere.' : <>Diferença: <b>{dif > 0 ? '+' : '−'}{formatarM2(Math.abs(dif))}</b> ({dif > 0 ? '+' : '−'}{formatarTapetes(Math.abs(dif))}) — ajuste {dif > 0 ? 'positivo' : 'negativo'}</>}
          </div>
        )}
        <Campo rotulo="Justificativa (obrigatória)">
          <textarea rows={3} value={just} onChange={(e) => setJust(e.target.value)} placeholder="Ex.: tapetes secos descartados, erro de contagem anterior…" />
        </Campo>
        <Campo rotulo="Data da conferência"><input type="date" value={data} max={hojeISO()} onChange={(e) => setData(e.target.value)} /></Campo>
        {erro && <p className="erro">{erro}</p>}
        <Botao carregando={carregando} onClick={salvar} disabled={real == null || just.trim().length < 3}>Registrar ajuste</Botao>
      </main>
    </>
  );
}

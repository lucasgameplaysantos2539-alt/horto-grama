import { useState } from 'react';
import { registrarEntrada } from '../lib/api.js';
import { formatarM2, formatarTapetes } from '../lib/calc.js';
import { Botao, Campo, CampoQuantidade, Topo } from '../ui.jsx';

export default function Entrada({ estoque, atualizar, avisar, voltar, ir }) {
  const [q, setQ] = useState({ tapetes: null, erro: null });
  const [obs, setObs] = useState('');
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);
  const t = q.tapetes;

  const salvar = async () => {
    if (!t) return setErro(q.erro || 'Informe a quantidade recebida.');
    setCarregando(true); setErro('');
    try {
      await registrarEntrada(t, obs);
      await atualizar();
      avisar(`Entrada de ${formatarM2(t)} registrada.`, { tipo: 'ok' });
      voltar();
    } catch (e) { setErro(e.message); setCarregando(false); }
  };

  return (
    <>
      <Topo titulo="Entrada de estoque" voltar={voltar} />
      <main className="conteudo">
        <CampoQuantidade rotulo="Quantidade recebida" atalhos={[50, 100, 200, 500]} onChange={(v) => { setQ(v); setErro(''); }} autoFocus />
        {q.erro && <p className="erro">{q.erro}</p>}
        <div className="resumo-venda">
          <div><span>Tapetes</span><b>{t != null ? formatarTapetes(t, false) : '—'}</b></div>
          <div><span>Estoque atual</span><b>{formatarM2(estoque.saldo_tapetes)}</b></div>
          <div><span>Estoque após</span><b>{t != null ? formatarM2(estoque.saldo_tapetes + t) : '—'}</b></div>
        </div>
        <Campo rotulo="Observação (opcional)"><input value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ex.: fornecedor, nota fiscal, placa do caminhão" /></Campo>
        <p className="texto-suave">Data e horário são registrados automaticamente.</p>
        {erro && <p className="erro">{erro}</p>}
        <Botao carregando={carregando} onClick={salvar} disabled={!t}>Adicionar ao estoque</Botao>
        <button className="link" onClick={() => ir('limpar')}>Não quer somar ao estoque velho? Começar estoque novo →</button>
      </main>
    </>
  );
}

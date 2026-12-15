import { useState } from 'react';
import { iniciarEstoque } from '../lib/api.js';
import { hojeISO, formatarM2, formatarTapetes } from '../lib/calc.js';
import { Botao, BotaoArquivo, Campo, CampoQuantidade, Topo } from '../ui.jsx';
import { restaurarBackup } from '../lib/local.js';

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

  const restaurar = async (texto) => {
    setErro('');
    try { const r = restaurarBackup(texto); await onPronto(`Backup restaurado: ${r.movimentacoes} movimentações.`); }
    catch (e) { setErro(e.message); }
  };

  return (
    <>
      <Topo titulo="Estoque inicial" />
      <main className="conteudo">
        <div className="boas-vindas-card">
          <h2>Bem-vindo! 🌱</h2>
          <p>Para começar, informe quanta grama existe hoje no horto. Esse valor será a base de todos os cálculos.</p>
          <p className="texto-suave">Sem login e sem senha: tudo fica salvo neste celular e funciona sem internet.</p>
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

        <h3 className="secao">Já usava o app em outro celular?</h3>
        <p className="texto-suave">Escolha o arquivo de backup (.json) para trazer o estoque e todo o histórico.</p>
        <BotaoArquivo onTexto={restaurar}>📂 Restaurar backup</BotaoArquivo>
      </main>
    </>
  );
}

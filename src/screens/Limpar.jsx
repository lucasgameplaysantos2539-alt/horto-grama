import { useState } from 'react';
import { listarMovimentacoes } from '../lib/api.js';
import { limparHistorico, marcarBackup, ultimoBackup } from '../lib/local.js';
import { formatarM2, formatarTapetes, formatarDataHora } from '../lib/calc.js';
import { Botao, CampoQuantidade, Modal, Topo } from '../ui.jsx';

export default function Limpar({ estoque, atualizar, avisar, voltar, ir }) {
  const [modo, setModo] = useState('novo'); // 'novo' = estoque novo chegou · 'manter' = só apagar histórico
  const [q, setQ] = useState({ tapetes: null, erro: null });
  const [modal, setModal] = useState(null);
  const [baixando, setBaixando] = useState(false);
  const [feito, setFeito] = useState(ultimoBackup());
  const saldo = estoque.saldo_tapetes;
  const inicio = modo === 'novo' ? q.tapetes : saldo;

  const backup = async () => {
    setBaixando(true);
    try {
      const movs = await listarMovimentacoes();
      const ex = await import('../lib/export.js');
      ex.backupJson(estoque, movs);
      marcarBackup(); setFeito(ultimoBackup());
    } catch (e) { avisar(e.message, { tipo: 'erro' }); }
    setBaixando(false);
  };

  const confirmar = () => {
    if (inicio == null) return;
    const texto = (
      <>
        <p>{modo === 'novo'
          ? <>Todo o histórico (vendas, entradas e ajustes) será <b>apagado</b> e o estoque passa a ser <b>{formatarM2(inicio)}</b> ({formatarTapetes(inicio)}). O estoque velho de {formatarM2(saldo)} será descartado.</>
          : <>Todo o histórico (vendas, entradas e ajustes) será <b>apagado</b>. O estoque continua em <b>{formatarM2(saldo)}</b>.</>}</p>
        <p>Isso <b>não pode ser desfeito</b>{feito ? '.' : ' e você ainda não fez backup.'} Tem certeza que quer apagar?</p>
      </>
    );
    setModal(
      <Modal titulo="Apagar o histórico?" texto={texto} confirmar="Sim, apagar" perigo onFechar={() => setModal(null)}
        onConfirmar={async () => {
          await limparHistorico(modo === 'novo' ? inicio : null);
          await atualizar();
          avisar(modo === 'novo' ? `Novo estoque de ${formatarM2(inicio)} começado. 🌱` : 'Histórico apagado.', { tipo: 'ok' });
          setTimeout(() => ir('painel'), 0);
        }} />,
    );
  };

  return (
    <>
      <Topo titulo="Novo estoque" voltar={voltar} />
      <main className="conteudo">
        <div className="boas-vindas-card">
          <p>Use quando chegar um <b>estoque novo</b> e você quiser começar do zero, sem misturar com o histórico do estoque velho.</p>
          <p className="texto-suave">Se só quer <b>somar</b> uma carga ao estoque que já existe, use <button className="link inline" onClick={() => ir('entrada')}>Entrada de estoque</button>.</p>
        </div>

        <h3 className="secao">1. Faça um backup antes (recomendado)</h3>
        <p className="texto-suave">{feito ? <>Último backup: <b>{formatarDataHora(feito)}</b>.</> : <b>Você ainda não fez nenhum backup.</b>} Assim o histórico velho fica guardado no WhatsApp ou Drive.</p>
        <Botao variante="secundario" carregando={baixando} onClick={backup}>💾 Fazer backup agora</Botao>

        <h3 className="secao">2. O que você quer fazer?</h3>
        <div className="opcoes-limpar">
          <label className={modo === 'novo' ? 'ativo' : ''}>
            <input type="radio" name="modo" checked={modo === 'novo'} onChange={() => setModo('novo')} />
            <span><b>Chegou estoque novo</b><small>Apaga o histórico e começa com a quantidade nova (o estoque velho é descartado).</small></span>
          </label>
          <label className={modo === 'manter' ? 'ativo' : ''}>
            <input type="radio" name="modo" checked={modo === 'manter'} onChange={() => setModo('manter')} />
            <span><b>Só apagar o histórico</b><small>Mantém o estoque atual de {formatarM2(saldo)} e limpa vendas, entradas e ajustes.</small></span>
          </label>
        </div>

        {modo === 'novo' && (
          <>
            <CampoQuantidade key="novo" rotulo="Quantidade do estoque novo" atalhos={[100, 200, 500, 1000]} onChange={setQ} />
            {q.erro && <p className="erro">{q.erro}</p>}
            {q.tapetes != null && <div className="previa"><span>Novo estoque</span><strong>{formatarTapetes(q.tapetes)}</strong><span>{formatarM2(q.tapetes)}</span></div>}
          </>
        )}

        <Botao variante="perigo" disabled={inicio == null} onClick={confirmar}>
          {modo === 'novo' ? '🗑️ Apagar histórico e começar estoque novo' : '🗑️ Apagar histórico'}
        </Botao>
      </main>
      {modal}
    </>
  );
}

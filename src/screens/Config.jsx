import { useState } from 'react';
import { salvarConfig, listarMovimentacoes } from '../lib/api.js';
import { supabase, lerConexao, esquecerConexao } from '../lib/supabase.js';
import { formatarMoeda, m2ParaTapetes, parseNumero, tapetesParaM2, formatarDataHora } from '../lib/calc.js';
import { Botao, Campo, Topo } from '../ui.jsx';
import { limparDemo } from '../lib/demo.js';

export default function Config({ estoque, atualizar, avisar, voltar }) {
  const [preco, setPreco] = useState((estoque.preco_m2_centavos / 100).toFixed(2).replace('.', ','));
  const [alerta, setAlerta] = useState(String(tapetesParaM2(estoque.alerta_minimo_tapetes)).replace('.', ','));
  const [salvando, setSalvando] = useState(false);
  const [baixando, setBaixando] = useState('');
  const [erro, setErro] = useState('');

  const precoCent = Math.round(parseNumero(preco) * 100);
  const salvar = async () => {
    setErro('');
    if (!(precoCent > 0)) return setErro('Preço inválido.');
    let alertaT;
    try { alertaT = alerta.trim() ? m2ParaTapetes(parseNumero(alerta)) : 0; } catch (e) { return setErro(e.message); }
    if (!(alertaT >= 0)) return setErro('Estoque mínimo inválido.');
    setSalvando(true);
    try { await salvarConfig(precoCent, alertaT); await atualizar(); avisar('Configurações salvas.', { tipo: 'ok' }); }
    catch (e) { setErro(e.message); }
    setSalvando(false);
  };

  const backup = async (tipo) => {
    setBaixando(tipo);
    try {
      const movs = await listarMovimentacoes();
      const ex = await import('../lib/export.js');
      if (tipo === 'json') ex.backupJson(estoque, movs);
      else await ex.excelMovimentacoes(movs, `backup-horto-${new Date().toISOString().slice(0, 10)}.xlsx`);
      localStorage.setItem('horto.ultimoBackup', new Date().toISOString());
    } catch (e) { avisar(e.message, { tipo: 'erro' }); }
    setBaixando('');
  };
  const ultimo = localStorage.getItem('horto.ultimoBackup');

  return (
    <>
      <Topo titulo="Configurações" voltar={voltar} />
      <main className="conteudo">
        <h3 className="secao">Venda</h3>
        <Campo rotulo="Preço por m² (R$)" dica={`Equivale a ${(precoCent / 400).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 3 })} por tapete (4 tapetes = 1 m²). Vale para as próximas vendas; vendas antigas mantêm o preço da época.`}>
          <input inputMode="decimal" value={preco} onChange={(e) => setPreco(e.target.value)} />
        </Campo>
        <Campo rotulo="Avisar quando o estoque ficar abaixo de (m²)" dica="Deixe 0 para desativar o alerta.">
          <input inputMode="decimal" value={alerta} onChange={(e) => setAlerta(e.target.value)} />
        </Campo>
        {erro && <p className="erro">{erro}</p>}
        <Botao carregando={salvando} onClick={salvar}>Salvar</Botao>

        <h3 className="secao">Backup e exportação</h3>
        <p className="texto-suave">Os dados ficam salvos com segurança no Supabase. Baixe também uma cópia de tempos em tempos.{ultimo && <> Último backup: <b>{formatarDataHora(ultimo)}</b>.</>}</p>
        <div className="botoes-linha">
          <Botao variante="secundario" carregando={baixando === 'json'} onClick={() => backup('json')}>💾 Backup (JSON)</Botao>
          <Botao variante="secundario" carregando={baixando === 'xlsx'} onClick={() => backup('xlsx')}>📗 Tudo em Excel</Botao>
        </div>

        <h3 className="secao">Conta</h3>
        {lerConexao()?.origem !== 'demo' && <p className="texto-suave">Conectado ao projeto <b>{lerConexao()?.url.replace('https://', '')}</b></p>}
        {lerConexao()?.origem === 'demo' ? (<>
          <p className="texto-suave">Você está no <b>modo demonstração</b>. Para usar de verdade, conecte o seu projeto do Supabase (veja o README).</p>
          <Botao onClick={() => { esquecerConexao(); window.location.hash = ''; window.location.reload(); }}>Conectar ao Supabase</Botao>
          <button className="link suave" onClick={() => { limparDemo(); window.location.hash = ''; window.location.reload(); }}>Apagar dados de demonstração</button>
        </>) : <Botao variante="secundario" onClick={async () => { await supabase().auth.signOut(); window.location.hash = ''; }}>Sair</Botao>}
        {lerConexao()?.origem === 'aparelho' && (
          <button className="link suave" onClick={async () => { await supabase().auth.signOut(); esquecerConexao(); window.location.reload(); }}>Desconectar deste projeto do Supabase</button>
        )}
        <p className="texto-suave centro-texto versao">Horto · Grama v1.0</p>
      </main>
    </>
  );
}

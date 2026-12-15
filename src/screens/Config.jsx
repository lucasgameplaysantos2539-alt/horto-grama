import { useState } from 'react';
import { salvarConfig, listarMovimentacoes } from '../lib/api.js';
import { formatarMoeda, m2ParaTapetes, parseNumero, tapetesParaM2, formatarDataHora } from '../lib/calc.js';
import { Botao, BotaoArquivo, Campo, Modal, Topo } from '../ui.jsx';
import { restaurarBackup, apagarTudo, marcarBackup, ultimoBackup } from '../lib/local.js';

export default function Config({ estoque, atualizar, avisar, voltar }) {
  const [preco, setPreco] = useState((estoque.preco_m2_centavos / 100).toFixed(2).replace('.', ','));
  const [alerta, setAlerta] = useState(String(tapetesParaM2(estoque.alerta_minimo_tapetes)).replace('.', ','));
  const [salvando, setSalvando] = useState(false);
  const [baixando, setBaixando] = useState('');
  const [erro, setErro] = useState('');
  const [modal, setModal] = useState(null);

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
      if (tipo === 'json') marcarBackup();
    } catch (e) { avisar(e.message, { tipo: 'erro' }); }
    setBaixando('');
  };
  const ultimo = ultimoBackup();

  const pedirRestauracao = (texto) => setModal(
    <Modal titulo="Restaurar backup?" confirmar="Restaurar" perigo
      texto="Os dados atuais deste celular serão trocados pelos dados do backup. Se tiver dúvida, faça um backup antes."
      onFechar={() => setModal(null)}
      onConfirmar={async () => { const r = restaurarBackup(texto); await atualizar(); avisar(`Backup restaurado: ${r.movimentacoes} movimentações.`, { tipo: 'ok' }); }} />,
  );
  const pedirApagar = () => setModal(
    <Modal titulo="Apagar todos os dados?" confirmar="Apagar tudo" perigo obrigatorio
      texto="O estoque e todo o histórico deste celular serão apagados. Isso não pode ser desfeito. Para confirmar, escreva APAGAR."
      rotuloCampo="Escreva APAGAR"
      onFechar={() => setModal(null)}
      onConfirmar={async (v) => { if (v.toUpperCase() !== 'APAGAR') throw new Error('Escreva APAGAR para confirmar.'); apagarTudo(); window.location.hash = ''; window.location.reload(); }} />,
  );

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
        <p className="texto-suave">Os dados ficam salvos só neste celular, sem login. Se o app for desinstalado ou o celular quebrar, eles se perdem — faça um backup toda semana e guarde no WhatsApp ou no Google Drive.{ultimo ? <> Último backup: <b>{formatarDataHora(ultimo)}</b>.</> : <> <b>Você ainda não fez nenhum backup.</b></>}</p>
        <div className="botoes-linha">
          <Botao variante="secundario" carregando={baixando === 'json'} onClick={() => backup('json')}>💾 Fazer backup</Botao>
          <Botao variante="secundario" carregando={baixando === 'xlsx'} onClick={() => backup('xlsx')}>📗 Tudo em Excel</Botao>
        </div>
        <BotaoArquivo onTexto={pedirRestauracao}>📂 Restaurar backup</BotaoArquivo>

        <h3 className="secao">Dados</h3>
        <Botao variante="secundario" onClick={() => { window.location.hash = 'limpar'; }}>🔄 Novo estoque / apagar histórico</Botao>
        <button className="link suave" onClick={pedirApagar}>Apagar todos os dados deste celular</button>
        <p className="texto-suave centro-texto versao">Horto · Grama v2.0 · sem login, funciona offline</p>
      </main>
      {modal}
    </>
  );
}

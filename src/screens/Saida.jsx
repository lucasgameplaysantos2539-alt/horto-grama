import { useState } from 'react';
import { registrarSaida, estornar } from '../lib/api.js';
import { formatarM2, formatarTapetes, formatarMoeda, valorCentavos, formatarDataHora } from '../lib/calc.js';
import { Botao, Campo, CampoQuantidade, Topo } from '../ui.jsx';

export default function Saida({ estoque, atualizar, avisar, voltar }) {
  const [q, setQ] = useState({ tapetes: null, erro: null });
  const [obs, setObs] = useState('');
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [recibo, setRecibo] = useState(null);
  const [chave, setChave] = useState(0);

  const saldo = estoque.saldo_tapetes;
  const t = q.tapetes;
  const valor = t ? valorCentavos(t, estoque.preco_m2_centavos) : 0;
  const falta = t != null && t > saldo;

  const salvar = async () => {
    if (!t) return setErro(q.erro || 'Informe a quantidade vendida.');
    if (falta) return setErro(`Estoque insuficiente: há apenas ${formatarM2(saldo)}.`);
    setCarregando(true); setErro('');
    try {
      const mov = await registrarSaida(t, obs);
      setRecibo(mov);
      atualizar();
      avisar(`Venda de ${formatarM2(t)} registrada.`, {
        tipo: 'ok', duracao: 8000,
        acao: { rotulo: 'Desfazer', fn: async () => {
          try { await estornar(mov.id, 'Desfeito logo após o registro'); avisar('Venda desfeita (estorno registrado).'); setRecibo(null); atualizar(); }
          catch (e) { avisar(e.message, { tipo: 'erro' }); }
        } },
      });
    } catch (e) { setErro(e.message); }
    finally { setCarregando(false); }
  };

  const novaVenda = () => { setRecibo(null); setObs(''); setQ({ tapetes: null, erro: null }); setChave((k) => k + 1); };

  if (recibo) {
    const tq = Math.abs(recibo.tapetes);
    const texto = `🌱 Venda de grama\n${formatarDataHora(recibo.criado_em)}\n${formatarM2(tq)} (${formatarTapetes(tq)})\nValor: ${formatarMoeda(Number(recibo.valor_centavos))}${recibo.observacao ? `\nObs.: ${recibo.observacao}` : ''}`;
    return (
      <>
        <Topo titulo="Venda registrada" voltar={voltar} />
        <main className="conteudo">
          <div className="recibo">
            <span className="recibo-ok">✓</span>
            <strong>{formatarMoeda(Number(recibo.valor_centavos))}</strong>
            <span>{formatarM2(tq)} · {formatarTapetes(tq)}</span>
            <span className="texto-suave">{formatarDataHora(recibo.criado_em)} · #{recibo.id}</span>
            {recibo.observacao && <em>{recibo.observacao}</em>}
            <span className="recibo-saldo">Estoque agora: <b>{formatarM2(recibo.saldo_apos)}</b> ({formatarTapetes(recibo.saldo_apos)})</span>
          </div>
          <Botao onClick={novaVenda}>+ Nova venda</Botao>
          <Botao variante="secundario" onClick={() => compartilhar(texto, avisar)}>Compartilhar comprovante</Botao>
          <Botao variante="secundario" onClick={voltar}>Voltar ao painel</Botao>
        </main>
      </>
    );
  }

  return (
    <>
      <Topo titulo="Registrar saída" voltar={voltar} />
      <main className="conteudo">
        <p className="texto-suave centro-texto">Disponível: <b>{formatarM2(saldo)}</b> ({formatarTapetes(saldo)})</p>
        <CampoQuantidade key={chave} rotulo="Quantidade vendida" onChange={(v) => { setQ(v); setErro(''); }} autoFocus />
        {q.erro && <p className="erro">{q.erro}</p>}

        <div className={`resumo-venda ${falta ? 'invalido' : ''}`}>
          <div><span>Tapetes</span><b>{t != null ? formatarTapetes(t, false) : '—'}</b></div>
          <div><span>Valor</span><b className="valor-grande">{formatarMoeda(valor)}</b></div>
          <div><span>Estoque após</span><b>{t != null ? (falta ? 'insuficiente' : formatarM2(saldo - t)) : '—'}</b></div>
        </div>

        <Campo rotulo="Observação (opcional)"><input value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ex.: cliente, endereço, forma de pagamento" /></Campo>
        {erro && <p className="erro">{erro}</p>}
        <Botao carregando={carregando} onClick={salvar} disabled={!t || falta}>
          {t ? `Confirmar venda · ${formatarMoeda(valor)}` : 'Confirmar venda'}
        </Botao>
      </main>
    </>
  );
}

export async function compartilhar(texto, avisar) {
  try {
    if (window.Android?.compartilharTexto) window.Android.compartilharTexto('Horto · Grama', texto);
    else if (navigator.share) await navigator.share({ text: texto });
    else { await navigator.clipboard.writeText(texto); avisar('Texto copiado.'); }
  } catch { /* usuário cancelou */ }
}

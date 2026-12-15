import { useEffect, useRef, useState } from 'react';
import { m2ParaTapetes, parseNumero, formatarM2, formatarTapetes } from './lib/calc.js';

export function Topo({ titulo, voltar, direita }) {
  return (
    <header className="topo">
      {voltar ? <button className="topo-voltar" onClick={voltar} aria-label="Voltar">‹</button> : <span className="topo-logo" aria-hidden>🌱</span>}
      <h1>{titulo}</h1>
      <div className="topo-dir">{direita}</div>
    </header>
  );
}

export function Cartao({ rotulo, valor, sub, destaque, alerta }) {
  return (
    <div className={`cartao ${destaque ? 'destaque' : ''} ${alerta ? 'alerta' : ''}`}>
      <span className="cartao-rotulo">{rotulo}</span>
      <strong className="cartao-valor">{valor}</strong>
      {sub && <span className="cartao-sub">{sub}</span>}
    </div>
  );
}

export function Botao({ children, variante = 'primario', carregando, ...p }) {
  return (
    <button className={`botao ${variante}`} disabled={carregando || p.disabled} {...p}>
      {carregando ? <span className="spinner" aria-label="Salvando" /> : children}
    </button>
  );
}

export function Campo({ rotulo, dica, children }) {
  return (
    <label className="campo">
      <span className="campo-rotulo">{rotulo}</span>
      {children}
      {dica && <span className="campo-dica">{dica}</span>}
    </label>
  );
}

/**
 * Entrada de quantidade em m² (padrão) ou em tapetes, com atalhos rápidos.
 * Chama onChange({ tapetes, erro }).
 */
export function CampoQuantidade({ rotulo = 'Quantidade', atalhos = [1, 5, 10, 20, 50], onChange, autoFocus, valorInicial = '' }) {
  const [texto, setTexto] = useState(valorInicial);
  const [unidade, setUnidade] = useState('m2');
  const ref = useRef();

  useEffect(() => { if (autoFocus) setTimeout(() => ref.current?.focus(), 50); }, [autoFocus]);

  useEffect(() => {
    const n = parseNumero(texto);
    if (texto === '') return onChange({ tapetes: null, erro: null });
    if (!Number.isFinite(n) || n < 0) return onChange({ tapetes: null, erro: 'Número inválido.' });
    if (unidade === 'tapetes') {
      return Number.isInteger(n) ? onChange({ tapetes: n, erro: null }) : onChange({ tapetes: null, erro: 'Tapetes devem ser um número inteiro.' });
    }
    try { onChange({ tapetes: m2ParaTapetes(n), erro: null }); }
    catch (e) { onChange({ tapetes: null, erro: e.message }); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texto, unidade]);

  const somar = (delta) => {
    const atual = parseNumero(texto);
    const novo = Math.max(0, (Number.isFinite(atual) ? atual : 0) + delta);
    setTexto(String(novo).replace('.', ','));
  };

  return (
    <div className="quantidade">
      <div className="quantidade-topo">
        <span className="campo-rotulo">{rotulo}</span>
        <div className="seletor" role="group" aria-label="Unidade">
          <button type="button" className={unidade === 'm2' ? 'ativo' : ''} onClick={() => setUnidade('m2')}>m²</button>
          <button type="button" className={unidade === 'tapetes' ? 'ativo' : ''} onClick={() => setUnidade('tapetes')}>tapetes</button>
        </div>
      </div>
      <div className="quantidade-linha">
        <button type="button" className="passo" onClick={() => somar(unidade === 'm2' ? -1 : -1)} aria-label="Diminuir">−</button>
        <input
          ref={ref}
          className="quantidade-input"
          inputMode="decimal"
          placeholder="0"
          value={texto}
          onChange={(e) => setTexto(e.target.value.replace(/[^\d.,]/g, ''))}
          onFocus={(e) => e.target.select()}
        />
        <span className="quantidade-unidade">{unidade === 'm2' ? 'm²' : 'tap.'}</span>
        <button type="button" className="passo" onClick={() => somar(1)} aria-label="Aumentar">+</button>
      </div>
      {atalhos?.length > 0 && (
        <div className="atalhos">
          {atalhos.map((a) => (
            <button type="button" key={a} onClick={() => setTexto(String(a))}>{a} {unidade === 'm2' ? 'm²' : ''}</button>
          ))}
        </div>
      )}
    </div>
  );
}

export const Qtd = ({ tapetes }) => (
  <span className="qtd"><b>{formatarM2(tapetes)}</b> <small>{formatarTapetes(tapetes)}</small></span>
);

export function Modal({ titulo, texto, rotuloCampo, obrigatorio, confirmar = 'Confirmar', perigo, onConfirmar, onFechar }) {
  const [valor, setValor] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');
  const ok = async () => {
    if (obrigatorio && valor.trim().length < 3) return setErro('Escreva pelo menos 3 letras.');
    setCarregando(true);
    try { await onConfirmar(valor.trim()); onFechar(); }
    catch (e) { setErro(e.message); setCarregando(false); }
  };
  return (
    <div className="modal-fundo" onClick={onFechar}>
      <div className="modal" role="dialog" aria-modal onClick={(e) => e.stopPropagation()}>
        <h2>{titulo}</h2>
        {texto && <div className="modal-texto">{texto}</div>}
        {rotuloCampo && (
          <Campo rotulo={rotuloCampo}>
            <textarea autoFocus rows={3} value={valor} onChange={(e) => { setValor(e.target.value); setErro(''); }} />
          </Campo>
        )}
        {erro && <p className="erro">{erro}</p>}
        <div className="modal-acoes">
          <Botao variante="secundario" onClick={onFechar}>Cancelar</Botao>
          <Botao variante={perigo ? 'perigo' : 'primario'} carregando={carregando} onClick={ok}>{confirmar}</Botao>
        </div>
      </div>
    </div>
  );
}

export function Toast({ toast, onFechar }) {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onFechar, toast.duracao || 4000);
    return () => clearTimeout(t);
  }, [toast, onFechar]);
  if (!toast) return null;
  return (
    <div className={`toast ${toast.tipo || ''}`} role="status">
      <span>{toast.texto}</span>
      {toast.acao && <button onClick={() => { toast.acao.fn(); onFechar(); }}>{toast.acao.rotulo}</button>}
    </div>
  );
}

export const ROTULO_TIPO = {
  inicial: 'Estoque inicial', entrada: 'Entrada', saida: 'Saída', ajuste: 'Ajuste', estorno: 'Estorno',
};
export const ICONE_TIPO = { inicial: '🌱', entrada: '🚚', saida: '🛒', ajuste: '⚖️', estorno: '↩️' };

/** Botão que abre um arquivo de backup (.json) e chama onTexto(conteúdo). */
export function BotaoArquivo({ children, onTexto, variante = 'secundario', carregando }) {
  const ref = useRef();
  const escolher = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const leitor = new FileReader();
    leitor.onload = () => onTexto(String(leitor.result));
    leitor.readAsText(f);
  };
  return (
    <>
      <Botao variante={variante} carregando={carregando} onClick={() => ref.current?.click()} type="button">{children}</Botao>
      <input ref={ref} type="file" accept=".json,application/json,text/plain,*/*" onChange={escolher} hidden />
    </>
  );
}

import { formatarDataHora, formatarM2, formatarTapetes, formatarMoeda } from '../lib/calc.js';
import { ICONE_TIPO, ROTULO_TIPO } from '../ui.jsx';

export const podeEstornar = (m) => ['saida', 'entrada', 'ajuste'].includes(m.tipo) && !m.estornado_por;

export default function Movimento({ m, onEstornar }) {
  const sinal = m.tapetes > 0 ? '+' : m.tapetes < 0 ? '−' : '±';
  return (
    <li className={`mov mov-${m.tipo} ${m.estornado_por ? 'estornado' : ''}`}>
      <span className="mov-icone" aria-hidden>{ICONE_TIPO[m.tipo]}</span>
      <div className="mov-corpo">
        <div className="mov-linha1">
          <strong>{ROTULO_TIPO[m.tipo]}</strong>
          <span className={`mov-qtd ${m.tapetes < 0 ? 'neg' : 'pos'}`}>{sinal}{formatarM2(Math.abs(m.tapetes))}</span>
        </div>
        <div className="mov-linha2">
          <span>{formatarDataHora(m.criado_em)} · #{m.id}</span>
          <span>{formatarTapetes(Math.abs(m.tapetes))}</span>
        </div>
        {(Number(m.valor_centavos) !== 0) && <div className="mov-valor">{formatarMoeda(Math.abs(Number(m.valor_centavos)))}{Number(m.valor_centavos) < 0 ? ' (devolvido)' : ''}</div>}
        {m.observacao && <div className="mov-obs">{m.observacao}</div>}
        <div className="mov-rodape">
          <span>Saldo: {formatarM2(m.saldo_anterior)} → <b>{formatarM2(m.saldo_apos)}</b></span>
          {m.estornado_por && <span className="selo">Estornado (#{m.estornado_por})</span>}
          {onEstornar && podeEstornar(m) && <button className="mini" onClick={() => onEstornar(m)}>Estornar</button>}
        </div>
      </div>
    </li>
  );
}

import { useState } from 'react';
import { Modal } from '../ui.jsx';
import { estornar } from '../lib/api.js';

/** Hook com o diálogo de estorno (exige motivo). */
export function useEstorno({ avisar, atualizar, depois }) {
  const [alvo, setAlvo] = useState(null);
  const modal = alvo && (
    <Modal
      titulo={`Estornar ${ROTULO_TIPO[alvo.tipo].toLowerCase()} #${alvo.id}?`}
      texto={<>
        <p>Será criada uma operação inversa de <b>{formatarM2(Math.abs(alvo.tapetes))}</b>{alvo.tipo === 'saida' && <> e <b>{formatarMoeda(Number(alvo.valor_centavos))}</b></>}. O registro original continua no histórico.</p>
      </>}
      rotuloCampo="Motivo do estorno"
      obrigatorio
      perigo
      confirmar="Estornar"
      onFechar={() => setAlvo(null)}
      onConfirmar={async (motivo) => {
        await estornar(alvo.id, motivo);
        avisar('Estorno registrado.', { tipo: 'ok' });
        await atualizar();
        depois?.();
      }}
    />
  );
  return [modal, setAlvo];
}

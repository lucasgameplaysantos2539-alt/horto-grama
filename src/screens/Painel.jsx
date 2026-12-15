import { formatarM2, formatarTapetes, formatarMoeda, nomeMes, mesISO } from '../lib/calc.js';
import { Cartao, Topo } from '../ui.jsx';
import Movimento, { useEstorno } from './Movimento.jsx';
import { diasSemBackup } from '../lib/local.js';

export default function Painel({ estoque, resumo, atualizar, avisar, ir }) {
  const [modal, abrirEstorno] = useEstorno({ avisar, atualizar });
  const saldo = estoque.saldo_tapetes;
  const baixo = estoque.alerta_minimo_tapetes > 0 && saldo <= estoque.alerta_minimo_tapetes;
  const hoje = resumo?.hoje || { tapetes: 0, valor: 0, quantidade: 0 };
  const mes = resumo?.mes || { tapetes: 0, valor: 0, quantidade: 0 };
  const dias = diasSemBackup();
  const lembrarBackup = (resumo?.ultimas?.length || 0) > 1 && (dias === null || dias >= 7);

  return (
    <>
      <Topo titulo="Horto · Grama" direita={<button className="topo-icone" onClick={() => ir('config')} aria-label="Configurações">⚙️</button>} />
      <main className="conteudo">
        {lembrarBackup && (
          <button className="aviso-backup" onClick={() => ir('config')}>
            <span>💾</span>
            <span><b>{dias === null ? 'Faça seu primeiro backup' : `Último backup há ${dias} dias`}</b><small>Os dados ficam só neste celular. Toque para salvar uma cópia.</small></span>
          </button>
        )}
        <section className={`estoque-hero ${baixo ? 'baixo' : ''}`}>
          <span className="estoque-rotulo">Estoque atual</span>
          <strong className="estoque-m2">{formatarM2(saldo, false)}<small> m²</small></strong>
          <span className="estoque-tapetes">{formatarTapetes(saldo)}</span>
          {baixo && <span className="estoque-alerta">⚠️ Estoque baixo — mínimo definido: {formatarM2(estoque.alerta_minimo_tapetes)}</span>}
        </section>

        <button className="botao-venda" onClick={() => ir('saida')}>
          <span className="bv-icone">🛒</span>
          <span><b>Registrar saída</b><small>Venda em m² · {formatarMoeda(estoque.preco_m2_centavos)}/m²</small></span>
        </button>

        <h3 className="secao">Hoje</h3>
        <div className="grade">
          <Cartao rotulo="Saída de hoje" valor={formatarM2(hoje.tapetes)} sub={formatarTapetes(hoje.tapetes)} />
          <Cartao rotulo="Vendas de hoje" valor={formatarMoeda(hoje.valor)} sub={`${hoje.quantidade} ${hoje.quantidade === 1 ? 'venda' : 'vendas'}`} destaque />
        </div>
        <h3 className="secao">{nomeMes(mesISO())}</h3>
        <div className="grade">
          <Cartao rotulo="Saída no mês" valor={formatarM2(mes.tapetes)} sub={formatarTapetes(mes.tapetes)} />
          <Cartao rotulo="Valor no mês" valor={formatarMoeda(mes.valor)} sub={`${mes.quantidade} vendas`} destaque />
        </div>

        <div className="acoes">
          <button onClick={() => ir('entrada')}><span>🚚</span>Entrada de estoque</button>
          <button onClick={() => ir('relatorios')}><span>📊</span>Relatórios</button>
          <button onClick={() => ir('historico')}><span>📜</span>Histórico</button>
          <button onClick={() => ir('ajuste')}><span>⚖️</span>Ajustar estoque</button>
        </div>
        <button className="botao-novo-estoque" onClick={() => ir('limpar')}>🔄 Chegou estoque novo? Começar do zero</button>

        {resumo?.ultimas?.length > 0 && (
          <>
            <h3 className="secao">Últimas movimentações</h3>
            <ul className="lista">{resumo.ultimas.map((m) => <Movimento key={m.id} m={m} onEstornar={abrirEstorno} />)}</ul>
            <button className="link" onClick={() => ir('historico')}>Ver histórico completo →</button>
          </>
        )}
      </main>
      {modal}
    </>
  );
}

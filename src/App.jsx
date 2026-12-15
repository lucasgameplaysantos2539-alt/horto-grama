import { useCallback, useEffect, useState } from 'react';
import { lerConexao, supabase } from './lib/supabase.js';
import { lerEstoque, dadosDoDia, dadosDoMes, ultimasMovimentacoes } from './lib/api.js';
import { hojeISO, mesISO } from './lib/calc.js';
import { resumoVendas } from './lib/reports.js';
import { Toast } from './ui.jsx';
import Conexao from './screens/Conexao.jsx';
import Login from './screens/Login.jsx';
import EstoqueInicial from './screens/EstoqueInicial.jsx';
import Painel from './screens/Painel.jsx';
import Saida from './screens/Saida.jsx';
import Entrada from './screens/Entrada.jsx';
import Ajuste from './screens/Ajuste.jsx';
import Relatorios from './screens/Relatorios.jsx';
import Historico from './screens/Historico.jsx';
import Config from './screens/Config.jsx';

// Navegação simples por hash (#saida, #relatorios...) — o botão "voltar" do Android funciona.
const telaAtual = () => window.location.hash.replace('#', '') || 'painel';

export default function App() {
  const [conexao, setConexao] = useState(lerConexao());
  const [sessao, setSessao] = useState(undefined); // undefined = carregando
  const [estoque, setEstoque] = useState(undefined);
  const [resumo, setResumo] = useState(null);
  const [tela, setTela] = useState(telaAtual());
  const [toast, setToast] = useState(null);
  const [erroCarga, setErroCarga] = useState('');

  useEffect(() => {
    const f = () => setTela(telaAtual());
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);

  // Botão "voltar" do celular no APK: volta para o painel antes de fechar o app.
  useEffect(() => {
    window.onAndroidBack = () => {
      if (document.querySelector('.modal-fundo')) { document.querySelector('.modal-fundo').click(); return true; }
      if (telaAtual() !== 'painel') { window.history.back(); return true; }
      return false;
    };
  }, []);

  const ir = useCallback((t) => { window.location.hash = t === 'painel' ? '' : t; if (t === 'painel') setTela('painel'); }, []);
  const voltar = useCallback(() => { if (window.history.length > 1 && telaAtual() !== 'painel') window.history.back(); else ir('painel'); }, [ir]);
  const avisar = useCallback((texto, extra = {}) => setToast({ texto, ...extra, id: Date.now() }), []);
  const fecharToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!conexao) return;
    if (conexao.origem === 'demo') { setSessao({ demo: true }); return; }
    const sb = supabase();
    sb.auth.getSession().then(({ data }) => setSessao(data.session));
    const { data: sub } = sb.auth.onAuthStateChange((_e, s) => setSessao(s));
    return () => sub.subscription.unsubscribe();
  }, [conexao]);

  const atualizar = useCallback(async () => {
    try {
      setErroCarga('');
      const est = await lerEstoque();
      setEstoque(est);
      if (!est) return;
      const r = await Promise.all([dadosDoDia(hojeISO()), dadosDoMes(mesISO()), ultimasMovimentacoes(6)]);
      const [dia, mes, ultimas] = [r[0], r[1], r[2]];
      setResumo({ hoje: resumoVendas(dia.movs), mes: resumoVendas(mes.movs), ultimas });
    } catch (e) {
      setErroCarga(e.message);
      setEstoque((v) => (v === undefined ? null : v));
    }
  }, []);

  useEffect(() => { if (sessao) atualizar(); }, [sessao, atualizar]);
  useEffect(() => {
    const f = () => { if (document.visibilityState === 'visible' && sessao) atualizar(); };
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, [sessao, atualizar]);

  let conteudo;
  if (!conexao) conteudo = <Conexao onPronto={() => setConexao(lerConexao())} />;
  else if (sessao === undefined) conteudo = <Carregando />;
  else if (!sessao) conteudo = <Login onTrocarConexao={() => setConexao(null)} />;
  else if (estoque === undefined) conteudo = erroCarga ? <ErroCarga msg={erroCarga} onTentar={atualizar} /> : <Carregando />;
  else if (estoque === null) conteudo = erroCarga ? <ErroCarga msg={erroCarga} onTentar={atualizar} /> : <EstoqueInicial onPronto={async () => { await atualizar(); avisar('Estoque inicial cadastrado! 🌱', { tipo: 'ok' }); }} />;
  else {
    const p = { estoque, resumo, atualizar, avisar, ir, voltar };
    const telas = { saida: Saida, entrada: Entrada, ajuste: Ajuste, relatorios: Relatorios, historico: Historico, config: Config };
    const Tela = telas[tela] || Painel;
    conteudo = <>{conexao.origem === 'demo' && <div className="faixa-demo">Modo demonstração — dados só neste aparelho. <button onClick={() => ir('config')}>Usar banco real</button></div>}{erroCarga && <div className="faixa-erro" onClick={atualizar}>⚠️ {erroCarga} — toque para tentar de novo</div>}<Tela key={tela} {...p} /></>;
  }

  return (
    <div className="app">
      {conteudo}
      <Toast toast={toast} onFechar={fecharToast} />
    </div>
  );
}

const Carregando = () => <div className="centro"><span className="spinner grande" /><p>Carregando…</p></div>;
const ErroCarga = ({ msg, onTentar }) => (
  <div className="centro"><p className="erro">{msg}</p><button className="botao primario" onClick={onTentar}>Tentar novamente</button></div>
);

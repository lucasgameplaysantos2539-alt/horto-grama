import { useState } from 'react';
import { salvarConexao, entrarModoDemo } from '../lib/supabase.js';
import { Botao, Campo } from '../ui.jsx';

export default function Conexao({ onPronto }) {
  const [url, setUrl] = useState('');
  const [chave, setChave] = useState('');
  const [erro, setErro] = useState('');
  const [testando, setTestando] = useState(false);

  const salvar = async (e) => {
    e.preventDefault();
    setErro('');
    if (!/^https:\/\/.+/.test(url.trim())) return setErro('A URL deve começar com https://');
    if (chave.trim().length < 20) return setErro('Cole a chave "anon" / "publishable" completa.');
    setTestando(true);
    try {
      const r = await fetch(url.trim().replace(/\/+$/, '') + '/auth/v1/settings', { headers: { apikey: chave.trim() } });
      if (!r.ok) throw new Error();
      salvarConexao(url, chave);
      onPronto();
    } catch {
      setErro('Não foi possível conectar. Confira a URL e a chave do projeto.');
    } finally { setTestando(false); }
  };

  return (
    <div className="tela-boas-vindas">
      <div className="marca"><span>🌱</span><h1>Horto · Grama</h1><p>Controle de estoque e vendas</p></div>
      <form className="painel-form" onSubmit={salvar}>
        <h2>Conectar ao banco de dados</h2>
        <p className="texto-suave">Feito só uma vez. No Supabase, abra <b>Project Settings → API</b> e copie os dois valores abaixo.</p>
        <Campo rotulo="URL do projeto">
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://xxxx.supabase.co" inputMode="url" autoCapitalize="off" />
        </Campo>
        <Campo rotulo="Chave pública (anon / publishable)">
          <input value={chave} onChange={(e) => setChave(e.target.value)} placeholder="eyJhbGciOi… ou sb_publishable_…" autoCapitalize="off" />
        </Campo>
        {erro && <p className="erro">{erro}</p>}
        <Botao type="submit" carregando={testando}>Conectar</Botao>
        <button type="button" className="link" onClick={() => { entrarModoDemo(); onPronto(); }}>Só quero experimentar (modo demonstração)</button>
        {!window.Android && <a className="link centro-texto" href="https://github.com/lucasgameplaysantos2539-alt/horto-grama/releases/latest/download/HortoGrama.apk">📱 Baixar o app para Android (APK)</a>}
      </form>
    </div>
  );
}

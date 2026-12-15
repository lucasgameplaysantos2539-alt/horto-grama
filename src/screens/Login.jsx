import { useState } from 'react';
import { supabase, esquecerConexao, lerConexao } from '../lib/supabase.js';
import { Botao, Campo } from '../ui.jsx';

export default function Login({ onTrocarConexao }) {
  const [email, setEmail] = useState(localStorage.getItem('horto.email') || '');
  const [senha, setSenha] = useState('');
  const [modo, setModo] = useState('entrar');
  const [erro, setErro] = useState('');
  const [info, setInfo] = useState('');
  const [carregando, setCarregando] = useState(false);

  const enviar = async (e) => {
    e.preventDefault();
    setErro(''); setInfo('');
    if (senha.length < 6) return setErro('A senha precisa ter pelo menos 6 caracteres.');
    setCarregando(true);
    const sb = supabase();
    try {
      localStorage.setItem('horto.email', email.trim());
      if (modo === 'entrar') {
        const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password: senha });
        if (error) throw new Error(/Invalid login/i.test(error.message) ? 'E-mail ou senha incorretos.' : /not confirmed/i.test(error.message) ? 'Confirme seu e-mail (veja a caixa de entrada) antes de entrar.' : error.message);
      } else {
        const { data, error } = await sb.auth.signUp({ email: email.trim(), password: senha });
        if (error) throw new Error(/disabled/i.test(error.message) ? 'Novos cadastros estão desativados neste projeto.' : error.message);
        if (!data.session) { setInfo('Acesso criado! Confirme pelo link enviado ao seu e-mail e depois entre.'); setModo('entrar'); }
      }
    } catch (e2) { setErro(e2.message); }
    finally { setCarregando(false); }
  };

  return (
    <div className="tela-boas-vindas">
      <div className="marca"><span>🌱</span><h1>Horto · Grama</h1><p>Controle de estoque e vendas</p></div>
      <form className="painel-form" onSubmit={enviar}>
        <h2>{modo === 'entrar' ? 'Entrar' : 'Criar acesso (primeira vez)'}</h2>
        <Campo rotulo="E-mail"><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required /></Campo>
        <Campo rotulo="Senha"><input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'} required /></Campo>
        {erro && <p className="erro">{erro}</p>}
        {info && <p className="ok">{info}</p>}
        <Botao type="submit" carregando={carregando}>{modo === 'entrar' ? 'Entrar' : 'Criar acesso'}</Botao>
        <button type="button" className="link" onClick={() => { setModo(modo === 'entrar' ? 'criar' : 'entrar'); setErro(''); }}>
          {modo === 'entrar' ? 'Primeiro acesso? Criar usuário' : 'Já tenho acesso — entrar'}
        </button>
        {lerConexao()?.origem === 'aparelho' && (
          <button type="button" className="link suave" onClick={() => { esquecerConexao(); onTrocarConexao(); }}>Trocar projeto do Supabase</button>
        )}
      </form>
    </div>
  );
}

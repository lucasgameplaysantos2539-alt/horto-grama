import { createClient } from '@supabase/supabase-js';

// A conexão pode vir das variáveis de build (.env) ou ser informada uma vez na
// tela de configuração do próprio app (fica salva só neste aparelho).
// Obs.: a chave "anon/publishable" do Supabase é pública por natureza; a
// proteção dos dados é feita pelo login + RLS no banco.
const CHAVE = 'horto.conexao';

export function lerConexao() {
  const env = { url: import.meta.env.VITE_SUPABASE_URL, chave: import.meta.env.VITE_SUPABASE_ANON_KEY };
  if (env.url && env.chave) return { ...env, origem: 'build' };
  if (localStorage.getItem('horto.modoDemo') === '1') return { url: 'demonstração', chave: '', origem: 'demo' };
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE) || 'null');
    if (salvo?.url && salvo?.chave) return { ...salvo, origem: 'aparelho' };
  } catch { /* ignora */ }
  return null;
}

export function salvarConexao(url, chave) {
  localStorage.setItem(CHAVE, JSON.stringify({ url: url.trim().replace(/\/+$/, ''), chave: chave.trim() }));
  cliente = null;
}
export function esquecerConexao() { localStorage.removeItem(CHAVE); localStorage.removeItem('horto.modoDemo'); cliente = null; }
export function entrarModoDemo() { localStorage.setItem('horto.modoDemo', '1'); }

let cliente = null;
export function supabase() {
  if (!cliente) {
    const c = lerConexao();
    if (!c) throw new Error('Supabase não configurado.');
    cliente = createClient(c.url, c.chave, { auth: { persistSession: true, autoRefreshToken: true } });
  }
  return cliente;
}

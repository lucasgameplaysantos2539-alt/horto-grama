-- =====================================================================
--  Horto · Controle de estoque de grama — schema do Supabase
--  Rode este arquivo inteiro no SQL Editor do Supabase (uma vez).
--
--  Princípios:
--   * Quantidades guardadas em TAPETES (inteiro); 1 m² = 4 tapetes.
--   * Valores guardados em CENTAVOS (inteiro). R$ 14,90/m² = 1490.
--   * O app NÃO escreve direto nas tabelas: toda movimentação passa por
--     funções (RPC) que travam o saldo (SELECT ... FOR UPDATE), validam e
--     gravam saldo + movimentação na MESMA transação. Estoque nunca fica
--     negativo e nunca diverge do histórico.
--   * Nada é apagado: erros são corrigidos com ESTORNO, que referencia a
--     movimentação original e a mantém no histórico.
-- =====================================================================

create table if not exists public.estoque (
  user_id               uuid primary key references auth.users (id) on delete cascade,
  saldo_tapetes         integer not null default 0 check (saldo_tapetes >= 0),
  preco_m2_centavos     integer not null default 1490 check (preco_m2_centavos > 0),
  alerta_minimo_tapetes integer not null default 0 check (alerta_minimo_tapetes >= 0),
  iniciado_em           timestamptz not null default now(),
  atualizado_em         timestamptz not null default now()
);

create table if not exists public.movimentacoes (
  id               bigint generated always as identity primary key,
  user_id          uuid not null references auth.users (id) on delete cascade,
  tipo             text not null check (tipo in ('inicial', 'entrada', 'saida', 'ajuste', 'estorno')),
  tapetes          integer not null,            -- variação no estoque (+ entra, − sai)
  valor_centavos   bigint  not null default 0,  -- valor da venda (saída) ou do estorno de uma venda
  preco_m2_centavos integer,                     -- preço vigente no momento da venda
  saldo_anterior   integer not null check (saldo_anterior >= 0),
  saldo_apos       integer not null check (saldo_apos >= 0),
  observacao       text,
  data_ref         date,                         -- data da contagem (estoque inicial / ajuste)
  estorno_de       bigint references public.movimentacoes (id),
  estornado_por    bigint references public.movimentacoes (id),
  criado_em        timestamptz not null default now(),
  check (saldo_apos = saldo_anterior + tapetes)
);

create index if not exists movimentacoes_user_data on public.movimentacoes (user_id, criado_em desc, id desc);
create unique index if not exists movimentacoes_um_estorno on public.movimentacoes (estorno_de) where estorno_de is not null;

-- ---------------------------------------------------------------------
--  Segurança: cada usuário só LÊ os próprios dados; escrita só via RPC.
-- ---------------------------------------------------------------------
alter table public.estoque enable row level security;
alter table public.movimentacoes enable row level security;

drop policy if exists "ler proprio estoque" on public.estoque;
create policy "ler proprio estoque" on public.estoque for select to authenticated using (user_id = auth.uid());
drop policy if exists "ler proprias movimentacoes" on public.movimentacoes;
create policy "ler proprias movimentacoes" on public.movimentacoes for select to authenticated using (user_id = auth.uid());

revoke all on public.estoque, public.movimentacoes from anon, authenticated;
grant select on public.estoque, public.movimentacoes to authenticated;

-- ---------------------------------------------------------------------
--  Função interna: grava a movimentação e atualiza o saldo atomicamente.
-- ---------------------------------------------------------------------
create or replace function public._movimentar(
  p_tipo text, p_tapetes integer, p_valor bigint, p_obs text,
  p_data_ref date default null, p_estorno_de bigint default null
) returns public.movimentacoes
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_est public.estoque;
  v_mov public.movimentacoes;
begin
  if v_uid is null then raise exception 'Não autenticado.'; end if;

  select * into v_est from public.estoque where user_id = v_uid for update;
  if not found then raise exception 'Cadastre o estoque inicial primeiro.'; end if;

  if v_est.saldo_tapetes + p_tapetes < 0 then
    raise exception 'Estoque insuficiente: há apenas % m² (% tapetes).',
      replace(rtrim(rtrim(to_char(v_est.saldo_tapetes / 4.0, 'FM999999990.99'), '0'), '.'), '.', ','), v_est.saldo_tapetes
      using errcode = 'P0001';
  end if;

  update public.estoque
     set saldo_tapetes = saldo_tapetes + p_tapetes, atualizado_em = now()
   where user_id = v_uid;

  insert into public.movimentacoes
    (user_id, tipo, tapetes, valor_centavos, preco_m2_centavos, saldo_anterior, saldo_apos, observacao, data_ref, estorno_de)
  values
    (v_uid, p_tipo, p_tapetes, coalesce(p_valor, 0),
     case when p_tipo = 'saida' then v_est.preco_m2_centavos end,
     v_est.saldo_tapetes, v_est.saldo_tapetes + p_tapetes,
     nullif(trim(p_obs), ''), p_data_ref, p_estorno_de)
  returning * into v_mov;

  return v_mov;
end $$;

revoke all on function public._movimentar(text, integer, bigint, text, date, bigint) from public, anon, authenticated;

-- ---------------------------------------------------------------------
--  1. Estoque inicial (só uma vez)
-- ---------------------------------------------------------------------
create or replace function public.iniciar_estoque(p_tapetes integer, p_data date, p_obs text default null)
returns public.movimentacoes
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_mov public.movimentacoes;
begin
  if v_uid is null then raise exception 'Não autenticado.'; end if;
  if p_tapetes is null or p_tapetes < 0 then raise exception 'Quantidade inválida.'; end if;
  if exists (select 1 from public.estoque where user_id = v_uid) then
    raise exception 'O estoque inicial já foi cadastrado. Use "Ajustar estoque".';
  end if;

  insert into public.estoque (user_id, saldo_tapetes) values (v_uid, p_tapetes);
  insert into public.movimentacoes (user_id, tipo, tapetes, saldo_anterior, saldo_apos, observacao, data_ref)
  values (v_uid, 'inicial', p_tapetes, 0, p_tapetes, nullif(trim(p_obs), ''), coalesce(p_data, current_date))
  returning * into v_mov;
  return v_mov;
end $$;

-- ---------------------------------------------------------------------
--  2. Saída (venda) — valor = tapetes/4 × preço do m², 2 casas decimais
-- ---------------------------------------------------------------------
create or replace function public.registrar_saida(p_tapetes integer, p_obs text default null)
returns public.movimentacoes
language plpgsql security definer set search_path = public as $$
declare v_preco integer;
begin
  if p_tapetes is null or p_tapetes <= 0 then raise exception 'Informe uma quantidade maior que zero.'; end if;
  select preco_m2_centavos into v_preco from public.estoque where user_id = auth.uid();
  return public._movimentar('saida', -p_tapetes, round(p_tapetes * v_preco / 4.0)::bigint, p_obs);
end $$;

-- ---------------------------------------------------------------------
--  3. Entrada de estoque (nova carga)
-- ---------------------------------------------------------------------
create or replace function public.registrar_entrada(p_tapetes integer, p_obs text default null)
returns public.movimentacoes
language plpgsql security definer set search_path = public as $$
begin
  if p_tapetes is null or p_tapetes <= 0 then raise exception 'Informe uma quantidade maior que zero.'; end if;
  return public._movimentar('entrada', p_tapetes, 0, p_obs);
end $$;

-- ---------------------------------------------------------------------
--  4. Ajuste por conferência física (justificativa obrigatória)
-- ---------------------------------------------------------------------
create or replace function public.ajustar_estoque(p_tapetes_real integer, p_justificativa text, p_data date default null)
returns public.movimentacoes
language plpgsql security definer set search_path = public as $$
declare v_saldo integer;
begin
  if p_tapetes_real is null or p_tapetes_real < 0 then raise exception 'Quantidade real inválida.'; end if;
  if length(trim(coalesce(p_justificativa, ''))) < 3 then raise exception 'Informe a justificativa do ajuste.'; end if;
  select saldo_tapetes into v_saldo from public.estoque where user_id = auth.uid() for update;
  if not found then raise exception 'Cadastre o estoque inicial primeiro.'; end if;
  return public._movimentar('ajuste', p_tapetes_real - v_saldo, 0, p_justificativa, coalesce(p_data, current_date));
end $$;

-- ---------------------------------------------------------------------
--  5. Estorno: cria a operação inversa e marca a original (sem apagar)
-- ---------------------------------------------------------------------
create or replace function public.estornar_movimentacao(p_id bigint, p_motivo text)
returns public.movimentacoes
language plpgsql security definer set search_path = public as $$
declare v_orig public.movimentacoes; v_mov public.movimentacoes;
begin
  if length(trim(coalesce(p_motivo, ''))) < 3 then raise exception 'Informe o motivo do estorno.'; end if;
  perform 1 from public.estoque where user_id = auth.uid() for update;

  select * into v_orig from public.movimentacoes where id = p_id and user_id = auth.uid() for update;
  if not found then raise exception 'Movimentação não encontrada.'; end if;
  if v_orig.tipo not in ('saida', 'entrada', 'ajuste') then raise exception 'Este tipo de movimentação não pode ser estornado.'; end if;
  if v_orig.estornado_por is not null then raise exception 'Esta movimentação já foi estornada.'; end if;

  v_mov := public._movimentar('estorno', -v_orig.tapetes, -v_orig.valor_centavos,
                              'Estorno de #' || v_orig.id || ': ' || trim(p_motivo), null, v_orig.id);
  update public.movimentacoes set estornado_por = v_mov.id where id = v_orig.id;
  return v_mov;
end $$;

-- ---------------------------------------------------------------------
--  6. Configurações (preço do m² para próximas vendas, alerta de estoque)
-- ---------------------------------------------------------------------
create or replace function public.salvar_config(p_preco_m2_centavos integer, p_alerta_minimo_tapetes integer)
returns public.estoque
language plpgsql security definer set search_path = public as $$
declare v public.estoque;
begin
  if p_preco_m2_centavos is null or p_preco_m2_centavos <= 0 then raise exception 'Preço inválido.'; end if;
  update public.estoque
     set preco_m2_centavos = p_preco_m2_centavos,
         alerta_minimo_tapetes = greatest(coalesce(p_alerta_minimo_tapetes, 0), 0),
         atualizado_em = now()
   where user_id = auth.uid()
  returning * into v;
  if not found then raise exception 'Cadastre o estoque inicial primeiro.'; end if;
  return v;
end $$;

revoke all on function public.iniciar_estoque(integer, date, text), public.registrar_saida(integer, text),
  public.registrar_entrada(integer, text), public.ajustar_estoque(integer, text, date),
  public.estornar_movimentacao(bigint, text), public.salvar_config(integer, integer)
  from public, anon;
grant execute on function public.iniciar_estoque(integer, date, text), public.registrar_saida(integer, text),
  public.registrar_entrada(integer, text), public.ajustar_estoque(integer, text, date),
  public.estornar_movimentacao(bigint, text), public.salvar_config(integer, integer)
  to authenticated;

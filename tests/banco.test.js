// Executa o schema.sql REAL num Postgres embutido (PGlite) e testa as regras
// de estoque do banco: atomicidade, estoque não negativo, estornos e ajustes.
import { describe, it, expect, beforeAll } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';

const USER = '11111111-1111-1111-1111-111111111111';
const OUTRO = '22222222-2222-2222-2222-222222222222';
let db;

// Simula o que o Supabase oferece: schema auth, auth.uid() e os papéis.
const STUB_SUPABASE = `
  create role anon; create role authenticated;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  insert into auth.users values ('${USER}'), ('${OUTRO}');
`;

const comoUsuario = async (uid) => db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid]);
const rpc = async (sql, params = []) => (await db.query(sql, params)).rows[0];
const saldo = async (uid = USER) =>
  (await db.query('select saldo_tapetes from public.estoque where user_id = $1', [uid])).rows[0]?.saldo_tapetes;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(STUB_SUPABASE);
  await db.exec(readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8'));
  await comoUsuario(USER);
});

describe('Banco de dados (schema.sql)', () => {
  it('cadastra o estoque inicial de 100 m² = 400 tapetes, só uma vez', async () => {
    const m = await rpc(`select * from iniciar_estoque(400, '2026-12-14', 'Contagem inicial')`);
    expect(m.tipo).toBe('inicial');
    expect(m.saldo_apos).toBe(400);
    expect(await saldo()).toBe(400);
    await expect(rpc(`select * from iniciar_estoque(10, null)`)).rejects.toThrow(/já foi cadastrado/);
  });

  it('venda 1: 5 m² -> 20 tapetes, R$ 74,50, estoque 95 m²', async () => {
    const m = await rpc(`select * from registrar_saida(20, 'Cliente A')`);
    expect(m.tapetes).toBe(-20);
    expect(Number(m.valor_centavos)).toBe(7450);
    expect(m.saldo_apos).toBe(380);
  });

  it('venda 2: 3 m² -> 12 tapetes, R$ 44,70, estoque 92 m²', async () => {
    const m = await rpc(`select * from registrar_saida(12)`);
    expect(Number(m.valor_centavos)).toBe(4470);
    expect(await saldo()).toBe(368);
  });

  it('venda de 7 m² -> 28 tapetes, R$ 104,30 (exemplo do enunciado)', async () => {
    const m = await rpc(`select * from registrar_saida(28)`);
    expect(Number(m.valor_centavos)).toBe(10430);
    expect(await saldo()).toBe(340); // 85 m²
  });

  it('venda de 1 tapete (0,25 m²) arredonda para R$ 3,73', async () => {
    const m = await rpc(`select * from registrar_saida(1)`);
    expect(Number(m.valor_centavos)).toBe(373);
    await rpc(`select * from estornar_movimentacao($1, 'teste de arredondamento')`, [m.id]);
    expect(await saldo()).toBe(340);
  });

  it('não permite estoque negativo e não grava nada quando recusa', async () => {
    const antes = (await db.query('select count(*)::int n from movimentacoes')).rows[0].n;
    await expect(rpc(`select * from registrar_saida(341)`)).rejects.toThrow(/Estoque insuficiente: há apenas 85 m²/);
    await expect(rpc(`select * from registrar_saida(0)`)).rejects.toThrow(/maior que zero/);
    expect((await db.query('select count(*)::int n from movimentacoes')).rows[0].n).toBe(antes);
    expect(await saldo()).toBe(340);
  });

  it('entrada de carga soma ao estoque', async () => {
    const m = await rpc(`select * from registrar_entrada(200, 'Carga do fornecedor')`);
    expect(m.saldo_apos).toBe(540);
  });

  it('ajuste registra a diferença e exige justificativa', async () => {
    await expect(rpc(`select * from ajustar_estoque(530, '')`)).rejects.toThrow(/justificativa/);
    const m = await rpc(`select * from ajustar_estoque(530, 'Tapetes danificados pela chuva')`);
    expect(m.tipo).toBe('ajuste');
    expect(m.tapetes).toBe(-10);
    expect(m.saldo_anterior).toBe(540);
    expect(await saldo()).toBe(530);
  });

  it('estorno devolve a quantidade, mantém o original e não pode ser repetido', async () => {
    const venda = await rpc(`select * from registrar_saida(8)`);
    const est = await rpc(`select * from estornar_movimentacao($1, 'Venda digitada errada')`, [venda.id]);
    expect(est.tapetes).toBe(8);
    expect(Number(est.valor_centavos)).toBe(-2980);
    expect(await saldo()).toBe(530);
    const orig = (await db.query('select * from movimentacoes where id = $1', [venda.id])).rows[0];
    expect(orig.estornado_por).toBe(est.id);
    await expect(rpc(`select * from estornar_movimentacao($1, 'de novo')`, [venda.id])).rejects.toThrow(/já foi estornada/);
    await expect(rpc(`select * from estornar_movimentacao($1, 'estorno do estorno')`, [est.id])).rejects.toThrow(/não pode ser estornado/);
  });

  it('saldo sempre confere com a soma do histórico', async () => {
    const { soma } = (await db.query('select sum(tapetes)::int soma from movimentacoes where user_id = $1', [USER])).rows[0];
    expect(soma).toBe(await saldo());
  });

  it('outro usuário não enxerga nem movimenta o estoque alheio', async () => {
    await comoUsuario(OUTRO);
    await expect(rpc(`select * from registrar_saida(4)`)).rejects.toThrow(/estoque inicial/);
    const alvo = (await db.query(`select id from movimentacoes where user_id = $1 and tipo = 'saida' and estornado_por is null limit 1`, [USER])).rows[0];
    await expect(rpc(`select * from estornar_movimentacao($1, 'tentativa')`, [alvo.id])).rejects.toThrow();
    await comoUsuario(USER);
  });
});

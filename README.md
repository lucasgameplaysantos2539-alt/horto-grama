# 🌱 Horto · Controle de Grama

Aplicativo web (PWA) para controlar o estoque e as vendas de grama de um horto, pensado para o celular Android.

- **Preço:** R$ 14,90 por m² · **1 m² = 4 tapetes** (R$ 3,725 por tapete)
- O valor é sempre calculado pelos m² e arredondado para 2 casas (ex.: 7 m² = 28 tapetes = **R$ 104,30**)
- Banco de dados **Supabase** (Postgres), com login e segurança por usuário
- Instalável na tela inicial do Android

## Baixar

- **App Android (APK):** [HortoGrama.apk](https://github.com/lucasgameplaysantos2539-alt/horto-grama/releases/latest/download/HortoGrama.apk) — ou veja em **Releases**, à direita.
- **No navegador:** <https://lucasgameplaysantos2539-alt.github.io/horto-grama/>

Cada push na `main` gera um APK novo em Releases e atualiza o site.

## Funcionalidades

| Tela | O que faz |
|---|---|
| **Estoque inicial** | Cadastrado na primeira vez (m², data da contagem, observação) — converte para tapetes |
| **Painel** | Estoque atual (m² e tapetes), saída e valor de hoje, acumulado do mês, últimas movimentações |
| **Registrar saída** | Digite os m² (ou tapetes) → vê na hora tapetes, valor e estoque restante. Bloqueia estoque negativo |
| **Entrada de estoque** | Registra novas cargas com data, horário e observação |
| **Relatório diário** | Qualquer data: m², tapetes, valor, nº de movimentações, estoque no fim do dia · PDF · compartilhar |
| **Relatório mensal** | Totais, média diária, dias de maior movimento, gráfico por dia · **PDF e Excel** |
| **Histórico** | Todas as movimentações, filtro por período, tipo e busca · Excel |
| **Ajustar estoque** | Conferência física: informa o real, o app calcula a diferença e exige justificativa |
| **Configurações** | Preço do m², alerta de estoque baixo, backup (JSON / Excel), sair |

### Extras de qualidade de vida
- **Desfazer** logo após registrar uma venda (gera estorno, sem apagar nada)
- **Comprovante da venda** para compartilhar no WhatsApp
- **Atalhos** de quantidade (1, 5, 10, 20, 50 m²), botões + / − e entrada em **m² ou tapetes**
- Aceita vírgula (`7,5`) e só permite múltiplos de 0,25 m² (1 tapete)
- **Alerta de estoque baixo** configurável (o painel fica laranja)
- **Estorno** de qualquer saída, entrada ou ajuste, com motivo obrigatório — o original continua no histórico
- **Modo demonstração** para testar o app sem configurar nada
- Botão "voltar" do Android funciona entre as telas

## Como colocar para funcionar (uma vez, ~10 minutos)

### 1. Criar o banco no Supabase (gratuito)
1. Crie uma conta em <https://supabase.com> e clique em **New project**.
2. No projeto, abra **SQL Editor → New query**, cole todo o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) e clique em **Run**.
3. Em **Authentication → Sign In / Providers → Email**, é recomendado **desativar "Confirm email"** (assim não precisa confirmar por e-mail).
4. Em **Project Settings → API** copie a **Project URL** e a chave **anon / publishable**.

### 2. Abrir o app no celular
1. Acesse o link do app no Chrome do Android.
2. Cole a URL e a chave do Supabase → **Conectar**.
3. Toque em **Primeiro acesso? Criar usuário**, crie seu e-mail e senha.
4. Depois de criar o seu usuário, volte ao Supabase em **Authentication → Sign In / Providers** e **desative "Allow new users to sign up"** — assim ninguém mais consegue criar conta.
5. No menu do Chrome (⋮) toque em **Adicionar à tela inicial / Instalar app**.

> A chave "anon/publishable" é pública por natureza; seus dados são protegidos pelo login e pelas regras de segurança (RLS) do banco. Nunca use a chave `service_role` no app.

## Como os dados ficam seguros e consistentes
- O app **não escreve direto nas tabelas**. Toda venda, entrada, ajuste e estorno passa por funções do banco que **travam o saldo**, validam e gravam saldo + movimentação **na mesma transação** — o estoque nunca fica negativo nem diverge do histórico.
- Quantidades são guardadas em **tapetes (inteiros)** e valores em **centavos (inteiros)** — sem erros de arredondamento.
- **Nada é apagado.** Erros são corrigidos com estorno, que aponta para a movimentação original.
- Cada usuário só enxerga os próprios dados (Row Level Security).
- Backup: o Supabase guarda o banco, e em **Configurações** você baixa uma cópia completa em JSON ou Excel.

## Desenvolvimento

```bash
npm install
npm run dev      # abre em http://localhost:5173
npm test         # testes de cálculo + testes do banco (schema.sql roda num Postgres embutido)
npm run build
```

Opcional: crie `.env` a partir de `.env.example` para o app já abrir conectado. No GitHub, o mesmo pode ser feito em **Settings → Secrets and variables → Actions → Variables** (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).

Cada push na branch `main` roda os testes e publica no **GitHub Pages** automaticamente.

### Testes obrigatórios (todos passando)
Estoque inicial 100 m² → venda 5 m² (20 tapetes, R$ 74,50) → venda 3 m² (12 tapetes, R$ 44,70) → venda 7 m² (28 tapetes, R$ 104,30) → estoque 85 m² (340 tapetes); total do dia 15 m², 60 tapetes, R$ 223,50. Também testa bloqueio de estoque negativo, entrada, ajuste com justificativa, estorno (sem duplicar) e isolamento entre usuários.

## Tecnologias
React 19 · Vite · vite-plugin-pwa · Supabase (Postgres + Auth) · jsPDF · ExcelJS · Vitest + PGlite

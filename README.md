# 🌱 Horto · Controle de Grama

Aplicativo web (PWA) para controlar o estoque e as vendas de grama de um horto, pensado para o celular Android.

- **Preço:** R$ 14,90 por m² · **1 m² = 4 tapetes** (R$ 3,725 por tapete)
- O valor é sempre calculado pelos m² e arredondado para 2 casas (ex.: 7 m² = 28 tapetes = **R$ 104,30**)
- **Sem login e sem senha:** os dados ficam salvos no próprio celular e o app funciona **sem internet**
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
| **Novo estoque** | Quando chega estoque novo: apaga o histórico velho e começa do zero (ou só limpa o histórico mantendo o estoque), com backup antes e pergunta de confirmação |
| **Configurações** | Preço do m², alerta de estoque baixo, backup (JSON / Excel), **restaurar backup**, apagar dados |

### Extras de qualidade de vida
- **Desfazer** logo após registrar uma venda (gera estorno, sem apagar nada)
- **Comprovante da venda** para compartilhar no WhatsApp
- **Atalhos** de quantidade (1, 5, 10, 20, 50 m²), botões + / − e entrada em **m² ou tapetes**
- Aceita vírgula (`7,5`) e só permite múltiplos de 0,25 m² (1 tapete)
- **Alerta de estoque baixo** configurável (o painel fica laranja)
- **Estorno** de qualquer saída, entrada ou ajuste, com motivo obrigatório — o original continua no histórico
- **Lembrete de backup** no painel quando passa 7 dias sem backup
- **Restaurar backup** na primeira tela (para trocar de celular) e nas Configurações
- Botão "voltar" do Android funciona entre as telas

## Como usar

1. Baixe e instale o **HortoGrama.apk** (link acima). Se o Android perguntar, permita instalar de fonte desconhecida.
2. Abra o app e informe o estoque inicial. Pronto — não precisa de conta, e-mail nem senha.
3. Faça um **backup** de vez em quando (Configurações → Fazer backup) e guarde no WhatsApp ou Google Drive. Os dados ficam só no celular: se desinstalar o app, eles se perdem.
4. Para atualizar o app, instale o APK novo **por cima**, sem desinstalar.

## Como os dados ficam consistentes
- Quantidades são guardadas em **tapetes (inteiros)** e valores em **centavos (inteiros)** — sem erros de arredondamento.
- O estoque nunca fica negativo, e nada é apagado: correções viram **estorno** e ficam no histórico.
- A restauração confere o backup inteiro antes de trocar os dados; se algo não bater, nada é alterado.

> A pasta `supabase/` guarda a versão antiga com banco online e login; o app atual não usa mais.

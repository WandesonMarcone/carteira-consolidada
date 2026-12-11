-- View de proventos de mercado da Carteira Consolidada (tela/agenda de
-- dividendos). Fonte: public.proventos_ativos, coletada pelo robô a
-- partir do Yahoo Finance (complementar) com enriquecimento oficial B3.
--
-- Limitações honestas da fonte (verificadas no Neon em 10/12/2026):
-- 471 linhas, 27 tickers, TODOS ações (0 FII/ETF/BDR); tipo sempre
-- DISTRIBUICAO (o Yahoo não distingue dividendo/JCP/rendimento);
-- data_pagamento NULL em 100% das linhas (conciliacoes_proventos_
-- oficiais vazia — o enriquecimento B3 ainda não materializou nenhuma
-- linha neste banco). A view só expõe o que existe; ausência de data
-- de pagamento ou de FII nunca vira dado inventado — a tela mostra
-- "Não informada" e o estado vazio correspondente.
--
-- Aplicar no Neon (console) e registrar no ledger compartilhado
-- public.schema_migrations, versão 20261210_proventos. Aplicação em
-- produção é um passo separado, fora desta PR.
--
-- DROP + CREATE em vez de CREATE OR REPLACE: produção já tem uma view
-- carteira_api.proventos de 10 colunas e a nova tem 12 (renomeia
-- classe → asset_type, insere nome, reordena). CREATE OR REPLACE VIEW
-- não permite renomear/reordenar/inserir colunas no meio — a aplicação
-- em 10/12/2026 falhou com 42P16. Nenhuma view depende de proventos,
-- então o DROP é seguro.
DROP VIEW IF EXISTS carteira_api.proventos;
CREATE VIEW carteira_api.proventos AS
SELECT
  p.ticker,
  lower(p.classe) AS asset_type,
  c.nome,
  p.classe,
  p.tipo,
  p.valor_unitario,
  p.moeda,
  p.data_ex,
  p.data_pagamento,
  p.fonte,
  p.qualidade_fonte,
  p.coletado_em
FROM public.proventos_ativos p
LEFT JOIN carteira_api.catalogo_ativos c
  ON c.ticker = p.ticker
 AND c.asset_type = lower(p.classe);

GRANT SELECT ON carteira_api.proventos TO authenticated;

# Migrations do Neon (carteira-consolidada)

Arquivos SQL aplicados na mão no console do Neon (o banco é compartilhado
com o robo-financeiro; o ledger compartilhado é `public.schema_migrations`,
com as colunas `version` e `aplicada_em`).

## Arquivos

- `20261210_catalogo_ativos.sql` — **definição única e canônica** da view
  `carteira_api.catalogo_ativos` (consolida as 3 versões contraditórias de
  20261204, apagadas nesta PR) + view `catalogo_filtros` + GRANTs, e a
  **taxonomia setorial da B3 em 3 níveis** (Setor → Subsetor → Segmento)
  para ações: tabelas `public.segmentos` e
  `public.classificacao_b3_empresas`, seed dos 10 setores / 31 subsetores /
  41 segmentos, classificação das 107 empresas (108 prefixos) e backfill
  dos 22 nomes de empresa ausentes. Detalhes em `docs/taxonomia_b3.md` e
  no mapeamento `neon/taxonomia_b3_mapeamento.csv`.
  - Registro no ledger: versão `20261210_catalogo_ativos`.
  - Aplicação no Neon de produção é um passo separado, fora desta PR.
  - Os 3 arquivos legados `20261204_catalogo_evidencias.sql`,
    `20261204_catalogo_evidencias_canonicas.sql` e
    `20261204_catalogo_paginado.sql` foram apagados — não reaplicar.

- `20261210_proventos.sql` — view `carteira_api.proventos` sobre
  `public.proventos_ativos` (tela/agenda de dividendos), com o nome do
  ativo via `catalogo_ativos` + GRANT. Fonte hoje: só Yahoo Finance
  (complementar), 471 linhas / 27 ações em 10/12/2026, 0 FII e 0 data
  de pagamento — a view expõe só o que existe.
  - Registro no ledger: versão `20261210_proventos`.
  - Aplicação no Neon de produção é um passo separado, fora desta PR.

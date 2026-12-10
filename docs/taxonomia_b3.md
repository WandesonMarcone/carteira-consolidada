# Taxonomia setorial da B3 — Setor → Subsetor → Segmento

A carteira usava os rótulos planos do cadastro da CVM (FCA, campo
`SETOR_ATIV`, ~70 rótulos de atividade): 40 rótulos distintos para 119
ações, misturando níveis, com rótulos de holding ("Emp. Adm. Part. - ...")
e quase-duplicatas ("Petróleo e Gás" vs "Petróleo, Gás & Biocombustíveis").
Desde a migration `20261210_catalogo_ativos.sql`, o catálogo expõe a
classificação oficial da B3 em 3 níveis para ações. FIIs não mudam
(continuam com família/segmento por evidência gerencial).

## Fonte

- **B3 — "Empresas Listadas"** (`sistemaswebb3-listados.b3.com.br/listedCompaniesPage/`),
  que publica a classificação setorial de cada companhia listada.
- **B3 — "Classificação Setorial das Empresas Negociadas na B3"**
  (planilha oficial, 13/11/2023, arquivo de 15/02/2024).
- Apoio: `cotab3.com.br/setores` (republicação da classificação oficial)
  e Status Invest (página "Setor, subsetor e segmentos de todas as ações").
- Levantamento feito em 10/12/2026. A B3 tem **10 setores**.

## Os 10 setores

Bens Industriais · Comunicações · Consumo Cíclico · Consumo não Cíclico ·
Financeiro · Materiais Básicos · Petróleo, Gás e Biocombustíveis · Saúde ·
Tecnologia da Informação · Utilidade Pública.

A árvore completa (setores, 31 subsetores, 41 segmentos) está no seed da
migration `neon/migrations/20261210_catalogo_ativos.sql` e no mapeamento
`neon/taxonomia_b3_mapeamento.csv` (108 linhas: 107 empresas + EMBJ, ver
abaixo). O documento de pesquisa completo está em
`~/workspace/setores-b3/taxonomia_b3.md`.

## Como funciona

- Tabela `public.classificacao_b3_empresas` (raiz PK, setor_id, subsetor_id,
  segmento_id, fonte, atualizado_em). A classificação é **por raiz de
  4 letras do ticker** (ex.: PETR), não por empresa_id — funciona mesmo sem
  vínculo em `empresa_ativos`.
- A view `catalogo_ativos` casa a classificação pelo prefixo do ticker
  (`substring(ticker FROM '^([A-Z0-9]{4})')` — inclui dígitos, pois a raiz
  da B3 é `B3SA`). Para ações, `setor` passa a ser o Setor B3, com
  `COALESCE` para o rótulo original caso falte classificação; as novas
  colunas `subsetor` e `segmento` só existem para ações. O rótulo CVM
  original continua guardado em `ativos_catalogo.setor`.
- A view `catalogo_filtros` expõe os 3 níveis; o frontend filtra por
  setor e por subsetor (cascata: trocar o setor zera o subsetor) e mostra
  os 3 níveis no cartão e na ficha do ativo.
- Empresas novas no futuro precisam de uma linha em
  `classificacao_b3_empresas` (follow-up: o robô ainda não classifica
  automaticamente).

## Casos ambíguos (decisão documentada, não adivinhada)

1. **AZUL4** — a planilha setorial B3 de 2023 traz o segmento como
   "Linhas Aéreas de Passageiros"; o site oficial da B3 atual, o
   Investidor10 e um documento de 2022 trazem "Transporte Aéreo".
   Adotado o rótulo atual do site oficial.
2. **CXSE3** — Status Invest e Investidor10 classificam como "Corretoras
   de Seguros"; o site oficial da B3 (ficha CXSE3) traz "Financeiro /
   Previdência e Seguros / Seguradoras". Adotado o oficial da B3.
   Holding com seguridade e corretagem.
3. **Petróleo** — na classificação oficial, o subsetor repete o nome do
   setor ("Petróleo, Gás e Biocombustíveis") e o segmento é "Exploração,
   Refino e Distribuição". (A auditoria comparativa de 08/12/2026 tinha
   colocado "Exploração, Refino e Distribuição" como subsetor; a planilha
   oficial B3-2023 e o cotab3 colocam esse rótulo no nível segmento.)
4. **EMBJ3 × EMBR3** — mesma empresa (Embraer, CNPJ 07689002000189).
   EMBJ3 é o ticker vigente desde 03/11/2025; EMBR3 é o legado. Como a
   classificação é por prefixo de ticker, as duas raízes têm linha
   (108 linhas de classificação para 107 empresas).

## Tickers extintos (só o nome histórico foi preenchido; troca de ticker é decisão à parte)

- **EMBR3** → EMBJ3 (desde 03/11/2025) · **NTCO3** → NATU3 (desde 02/07/2025)
- **CRFB3** extinto (último pregão 30/05/2025) — e com **CNPJ errado no
  catálogo** (06.164.253/0001-87 é da GOL); a migration corrige para
  75.315.333/0001-09, com teste travando o CNPJ errado.
- **MRFG3** → MBRF3 (desde 23/09/2025) — o CNPJ do catálogo
  (01.017.595/0001-38) não foi confirmado, por isso a migration **não**
  toca nele.
- **RAIZ4** → RAIZ55 · **PETZ3** a confirmar (incorporação pela Cobasi
  concluída 02/01/2026).

## Backfill de nomes (22 ações)

Os 22 nomes ausentes (todas fonte `config`) foram preenchidos com o nome
padrão CVM (maiúsculas, sem acento), verificado contra Brapi/CVM/Status
Invest — nunca adivinhado. A lista está no seed da migration (UPDATEs
com guarda `nome_emissor IS NULL`, para não sobrescrever nomes já
existentes) e em `~/workspace/setores-b3/nomes_22.md`. Dois placeholders
em `empresas` também foram corrigidos: `CSNA` → COMPANHIA SIDERURGICA
NACIONAL e `RAIZ` → RAIZEN S.A.

## Regenerar o seed

O seed da migration foi gerado a partir de `neon/taxonomia_b3_mapeamento.csv`
e `~/workspace/setores-b3/nomes_22.md` pelo gerador
`/tmp/carteira-setores/gen_seed.py` (IDs determinísticos: setores 1..N em
ordem B3, subsetores 101.., segmentos 1001..). Se o mapeamento mudar,
regenere e substitua os blocos de seed da migration.

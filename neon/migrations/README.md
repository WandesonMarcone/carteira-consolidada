# Migrations Neon — Carteira Consolidada

Os arquivos desta pasta definem as views de leitura do schema `carteira_api`
no Neon. Não há runner automático: as migrations são aplicadas manualmente
(no editor SQL do console do Neon) e registradas no ledger compartilhado
`public.schema_migrations` (o mesmo usado pelo Robô Financeiro).

## Convenção

- Um arquivo por mudança, nome `AAAAMMDD_nome.sql`, aplicado em ordem
  alfabética (que é a ordem cronológica, pelo prefixo de data).
- **Uma só definição por view.** Nunca criar um segundo arquivo redefinindo
  a mesma view: a última definição aplicada vence e apaga a anterior.
- Ao aplicar em produção, registrar a versão (o nome do arquivo sem `.sql`):
  `INSERT INTO public.schema_migrations (version, aplicada_em)
   VALUES ('<versao>', now());`
  A versão usa o formato de data (`AAAAMMDD_...`), diferente da sequência
  de 4 dígitos do Robô (`0039_...`), para não colidir com ela.
- O teste `tests/test_neon_migrations.py` impede que uma segunda definição
  de `catalogo_ativos` volte a existir.

## Registro de aplicadas

| Versão | Arquivo | Aplicada em produção? |
|---|---|---|
| 20261210_catalogo_ativos | 20261210_catalogo_ativos.sql | Não — a aplicação é um passo separado, após o merge desta PR. |

## Histórico: o conflito das 3 views (dez/2026)

Em 04/12/2026 existiam 3 arquivos redefinindo `carteira_api.catalogo_ativos`
sem número de ordem: `20261204_catalogo_evidencias.sql`,
`20261204_catalogo_evidencias_canonicas.sql` e `20261204_catalogo_paginado.sql`.
O "paginado" apagava o JOIN com as evidências documentais e fixava
`classification_status` em "Classificação preliminar do catálogo" — aplicado
por último (é o último em ordem alfabética), ele faria a classificação com
evidência sumir da tela. Conferido em 10/12/2026: a versão no ar era a
canônica (com evidência), ou seja, nada havia quebrado ainda.
A correção consolidou tudo em `20261210_catalogo_ativos.sql` (a definição
canônica, idêntica à que estava no ar, mais `catalogo_filtros` e os GRANTs
do arquivo paginado) e apagou os 3 arquivos conflitantes (recuperáveis pelo
histórico do git). As colunas da view não mudaram.

-- Definição ÚNICA e consolidada de carteira_api.catalogo_ativos.
--
-- Conflito resolvido: em 04/12/2026 existiam 3 arquivos em neon/migrations/
-- redefinindo esta mesma view (20261204_catalogo_evidencias.sql,
-- 20261204_catalogo_evidencias_canonicas.sql e 20261204_catalogo_paginado.sql),
-- sem número de ordem. O arquivo "paginado" apagava o JOIN com as evidências
-- documentais e fixava classification_status em "Classificação preliminar do
-- catálogo"; aplicado por último (é o último em ordem alfabética), ele faria
-- a classificação com evidência sumir da tela.
-- Esta é agora a ÚNICA definição da view. O corpo abaixo é idêntico ao da
-- versão canônica (20261204_catalogo_evidencias_canonicas.sql), que é a que
-- estava no ar em produção em 10/12/2026 (conferido em pg_views): mantém o
-- JOIN com evidencias_taxonomia_ativos + documentos_qualitativos e a
-- apresentação canônica do segmento. As colunas não mudam (o frontend lê
-- ticker, asset_type, nome, cnpj, setor, fonte, atualizado_em, family,
-- segment, classification_status).
-- A view carteira_api.catalogo_filtros e os GRANTs vieram do arquivo
-- "paginado" e foram mantidos aqui para nada se perder na consolidação.
-- Registro: ao aplicar em produção, registrar a versão
-- "20261210_catalogo_ativos" em public.schema_migrations
-- (INSERT INTO public.schema_migrations (version, aplicada_em)
--  VALUES ('20261210_catalogo_ativos', now());).
-- A aplicação em produção é um passo SEPARADO e não faz parte da PR que
-- trouxe este arquivo.
CREATE OR REPLACE VIEW carteira_api.catalogo_ativos AS
SELECT a.ticker, a.asset_type, a.nome, a.cnpj,
  COALESCE(doc.segmento, a.setor) AS setor, a.fonte, a.atualizado_em,
  CASE WHEN a.asset_type = 'fii' THEN
    COALESCE(doc.classe::text, CASE a.setor
      WHEN 'CRI' THEN 'Papel'
      WHEN 'Logística' THEN 'Tijolo'
      WHEN 'Shoppings' THEN 'Tijolo'
      WHEN 'Renda Urbana' THEN 'Tijolo'
      WHEN 'Misto' THEN 'Multissegmento'
      WHEN 'Multicategoria' THEN 'Multissegmento'
      ELSE 'Em revisão' END)
  END AS family,
  CASE WHEN a.asset_type = 'fii' THEN
    COALESCE(CASE doc.segmento WHEN 'CRI' THEN 'Recebíveis (CRI)' WHEN 'Shoppings' THEN 'Shopping' WHEN 'Renda Urbana' THEN 'Renda urbana' ELSE doc.segmento END::text, CASE a.setor
      WHEN 'CRI' THEN 'Recebíveis (CRI)'
      WHEN 'Logística' THEN 'Logística'
      WHEN 'Shoppings' THEN 'Shopping'
      WHEN 'Renda Urbana' THEN 'Renda urbana'
      WHEN 'Misto' THEN 'Misto'
      WHEN 'Multicategoria' THEN 'Multicategoria'
      END)
  END AS segment,
  CASE WHEN doc.documento_id IS NOT NULL THEN 'Classificação com evidência de relatório gerencial'
       ELSE 'Classificação preliminar do catálogo' END AS classification_status
FROM carteira_api.ativos a
LEFT JOIN LATERAL (
  SELECT e.classe, e.segmento, e.documento_id
  FROM public.ativos p
  JOIN public.evidencias_taxonomia_ativos e ON e.ativo_id = p.id
  JOIN public.documentos_qualitativos d ON d.id = e.documento_id AND d.ativo_id = p.id
  WHERE a.asset_type = 'fii' AND p.ticker = a.ticker
    AND e.aplicado IS TRUE
    AND d.tipo_documento = 'Relatorio Gerencial'
    AND d.status_processamento = 'SALVO_DRIVE'
  ORDER BY e.criado_em DESC, e.id DESC LIMIT 1
) doc ON TRUE;

CREATE OR REPLACE VIEW carteira_api.catalogo_filtros AS
SELECT DISTINCT asset_type, setor, family, segment FROM carteira_api.catalogo_ativos;

GRANT SELECT ON carteira_api.catalogo_ativos, carteira_api.catalogo_filtros TO authenticated;

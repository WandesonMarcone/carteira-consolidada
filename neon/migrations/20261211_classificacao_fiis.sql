-- Classificação Papel/Tijolo de FIIs (item 49), 11/12/2026.
--
-- Problema: a view derivava family do segmento (Logística/Shoppings/
-- Renda Urbana -> Tijolo; Multicategoria/Misto -> Multissegmento).
-- Segmento de atuação não é mandato: MXRF11 (papel) tem segmento
-- "Logística" e KNSC11 (papel) "Multicategoria", igual a XPLG11/HGLG11
-- (tijolo). E a evidência documental só contava se viesse de relatório
-- gerencial salvo no Drive, então a classificação verificada pelo robô
-- (catálogo/composição CVM, sem documento) nunca chegava à tela.
--
-- Precedência nova, igual à do robô:
--   1. sobreposição manual bloqueada (Central);
--   2. evidência aplicada mais recente (documento oficial, catálogo
--      verificado ou composição CVM — documento_id pode ser NULL);
--   3. rótulo de mandato no setor (CRI -> Papel, Cotas de FIIs -> FOF,
--      Misto -> Híbrido);
--   4. "Em revisão" — segmento físico sozinho não prova Tijolo.
-- Vocabulário alinhado ao robô: Papel/Tijolo/FOF/Híbrido (antes
-- "Multissegmento"). Colunas e ordem idênticas às da view atual.
CREATE OR REPLACE VIEW carteira_api.catalogo_ativos AS
SELECT a.ticker, a.asset_type, a.nome, a.cnpj,
  CASE WHEN a.asset_type = 'acao' THEN COALESCE(b3setor.nome, a.setor)
       ELSE COALESCE(manual.segmento, doc.segmento, a.setor) END AS setor,
  a.fonte, a.atualizado_em,
  CASE WHEN a.asset_type = 'fii' THEN
    COALESCE(manual.classe::text, doc.classe::text, CASE a.setor
      WHEN 'CRI' THEN 'Papel'
      WHEN 'Cotas de FIIs' THEN 'FOF'
      WHEN 'Misto' THEN 'Híbrido'
      ELSE 'Em revisão' END)
  END AS family,
  CASE WHEN a.asset_type = 'fii' THEN
    COALESCE(
      CASE COALESCE(manual.segmento, doc.segmento)
        WHEN 'CRI' THEN 'Recebíveis (CRI)'
        WHEN 'Shoppings' THEN 'Shopping'
        WHEN 'Renda Urbana' THEN 'Renda urbana'
        ELSE COALESCE(manual.segmento, doc.segmento) END::text,
      CASE a.setor
        WHEN 'CRI' THEN 'Recebíveis (CRI)'
        WHEN 'Shoppings' THEN 'Shopping'
        WHEN 'Renda Urbana' THEN 'Renda urbana'
        ELSE a.setor END)
  END AS segment,
  CASE WHEN manual.classe IS NOT NULL THEN 'Classificação manual (Central)'
       WHEN doc.documento_id IS NOT NULL THEN 'Classificação com evidência de relatório gerencial'
       WHEN doc.classe IS NOT NULL THEN 'Classificação verificada pelo robô'
       ELSE 'Classificação preliminar do catálogo' END AS classification_status,
  CASE WHEN a.asset_type = 'acao' THEN b3subsetor.nome END AS subsetor,
  CASE WHEN a.asset_type = 'acao' THEN b3segmento.nome END AS segmento
FROM carteira_api.ativos a
LEFT JOIN LATERAL (
  SELECT s.classe, s.segmento
  FROM public.ativos p
  JOIN public.sobreposicoes_manuais_ativos s ON s.ativo_id = p.id
  WHERE a.asset_type = 'fii' AND p.ticker = a.ticker
    AND s.bloqueado IS TRUE
    AND s.classe IS NOT NULL
  ORDER BY s.atualizado_em DESC LIMIT 1
) manual ON TRUE
LEFT JOIN LATERAL (
  SELECT e.classe, e.segmento, e.documento_id
  FROM public.ativos p
  JOIN public.evidencias_taxonomia_ativos e ON e.ativo_id = p.id
  WHERE a.asset_type = 'fii' AND p.ticker = a.ticker
    AND e.aplicado IS TRUE
  ORDER BY e.criado_em DESC, e.id DESC LIMIT 1
) doc ON TRUE
LEFT JOIN public.classificacao_b3_empresas class_b3
  ON class_b3.raiz = substring(a.ticker FROM '^([A-Z0-9]{4})')
  AND a.asset_type = 'acao'
LEFT JOIN public.setores b3setor ON b3setor.id = class_b3.setor_id
LEFT JOIN public.subsetores b3subsetor ON b3subsetor.id = class_b3.subsetor_id
LEFT JOIN public.segmentos b3segmento ON b3segmento.id = class_b3.segmento_id;

DROP VIEW IF EXISTS carteira_api.catalogo_filtros;
CREATE VIEW carteira_api.catalogo_filtros AS
SELECT DISTINCT asset_type, setor, subsetor, segmento, family, segment FROM carteira_api.catalogo_ativos;

GRANT SELECT ON carteira_api.catalogo_ativos, carteira_api.catalogo_filtros TO authenticated;

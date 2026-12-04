-- Padroniza a apresentação do segmento confirmado com o restante do catálogo.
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


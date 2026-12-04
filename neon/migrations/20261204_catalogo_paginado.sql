-- Views públicas somente de leitura para paginação e filtros da Carteira.
CREATE OR REPLACE VIEW carteira_api.catalogo_ativos AS
SELECT a.ticker, a.asset_type, a.nome, a.cnpj, a.setor, a.fonte, a.atualizado_em,
  CASE WHEN a.asset_type = 'fii' THEN
    CASE a.setor
      WHEN 'CRI' THEN 'Papel'
      WHEN 'Logística' THEN 'Tijolo'
      WHEN 'Shoppings' THEN 'Tijolo'
      WHEN 'Renda Urbana' THEN 'Tijolo'
      WHEN 'Misto' THEN 'Multissegmento'
      WHEN 'Multicategoria' THEN 'Multissegmento'
      ELSE 'Em revisão' END
  END AS family,
  CASE WHEN a.asset_type = 'fii' THEN
    CASE a.setor
      WHEN 'CRI' THEN 'Recebíveis (CRI)'
      WHEN 'Logística' THEN 'Logística'
      WHEN 'Shoppings' THEN 'Shopping'
      WHEN 'Renda Urbana' THEN 'Renda urbana'
      WHEN 'Misto' THEN 'Misto'
      WHEN 'Multicategoria' THEN 'Multicategoria'
      END
  END AS segment,
  'Classificação preliminar do catálogo'::text AS classification_status
FROM carteira_api.ativos a;

CREATE OR REPLACE VIEW carteira_api.catalogo_filtros AS
SELECT DISTINCT asset_type, setor, family, segment FROM carteira_api.catalogo_ativos;

GRANT SELECT ON carteira_api.catalogo_ativos, carteira_api.catalogo_filtros TO authenticated;

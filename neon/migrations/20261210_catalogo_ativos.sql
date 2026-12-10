-- Definição ÚNICA e consolidada de carteira_api.catalogo_ativos, com a
-- taxonomia B3 de setores em 3 níveis (Setor → Subsetor → Segmento).
--
-- Conflito resolvido (item ALTO da auditoria de 08/12/2026): em 04/12/2026
-- existiam 3 arquivos em neon/migrations/ redefinindo esta mesma view
-- (20261204_catalogo_evidencias.sql, 20261204_catalogo_evidencias_canonicas.sql
-- e 20261204_catalogo_paginado.sql), sem número de ordem. O arquivo "paginado"
-- apagava o JOIN com as evidências documentais e fixava classification_status
-- em "Classificação preliminar do catálogo"; aplicado por último (é o último em
-- ordem alfabética), ele faria a classificação com evidência sumir da tela.
-- Esta é agora a ÚNICA definição da view.
--
-- Esta PR incorpora a consolidação da PR #43 (mesmo arquivo, mesmo conteúdo
-- base) e soma a taxonomia B3: se a #43 mergear antes, o rebase é só manter
-- esta versão do arquivo; se esta mergear antes, a #43 deve ser fechada sem
-- merge, pois fica redundante.
--
-- Taxonomia B3 (10 setores + Outros): a classificação oficial da B3 por
-- Setor → Subsetor → Segmento, pela principal fonte de receita. O campo
-- `setor` exibido hoje vinha do cadastro da CVM (FCA, SETOR_ATIV), um rótulo
-- plano de atividade (~70 valores, sem subsetor nem segmento): 40 rótulos
-- distintos para 119 ações, misturando níveis, com rótulos de holding
-- ("Emp. Adm. Part. - ...") e quase-duplicatas. A partir desta migration, o
-- `setor` das ações na view é o Setor B3, e a view passa a expor também
-- `subsetor` e `segmento` (B3). O rótulo CVM original continua guardado em
-- ativos_catalogo.setor (fonte, sem normalização) — nada é apagado.
-- A classificação é POR EMPRESA (raiz de 4 letras), não por ticker: PETR3 e
-- PETR4 compartilham a mesma linha em classificacao_b3_empresas.
--
-- Tabelas de taxonomia: public.setores e public.subsetores já existiam (vazias);
-- public.segmentos é criada aqui. A classificação por empresa vive em
-- public.classificacao_b3_empresas (raiz → setor/subsetor/segmento).
--
-- Backfill de nomes: 22 ações estavam sem nome no catálogo (nome_emissor NULL,
-- fonte config). Os nomes abaixo foram verificados contra o cadastro CVM
-- (cadastro_cnpj_acoes), public.empresas e documentos CVM — nenhum foi
-- adivinhado (ver docs/taxonomia_b3.md). Casos especiais, sinalizados e NÃO
-- resolvidos por esta migration: 5 tickers são código extinto (EMBR3→EMBJ3,
-- NTCO3→NATU3, CRFB3 extinto, MRFG3→MBRF3, RAIZ4→RAIZ55) — o backfill preenche
-- o nome histórico, mas a troca do ticker vivo é decisão à parte. CRFB3 tinha
-- ainda o CNPJ errado no catálogo (o da GOL); o CNPJ correto é corrigido aqui.
--
-- Registro: ao aplicar em produção, registrar a versão
-- "20261210_catalogo_ativos" em public.schema_migrations
-- (INSERT INTO public.schema_migrations (version, aplicada_em)
--  VALUES ('20261210_catalogo_ativos', now());).
-- A aplicação em produção é um passo SEPARADO e não faz parte da PR que
-- trouxe este arquivo.

-- 1. Tabela de segmentos B3 (espelha o formato de setores/subsetores).
CREATE TABLE IF NOT EXISTS public.segmentos (
  id integer PRIMARY KEY,
  subsetor_id integer NOT NULL REFERENCES public.subsetores (id),
  nome character varying NOT NULL,
  slug character varying NOT NULL,
  fonte character varying NOT NULL DEFAULT 'B3',
  criado_em timestamp without time zone NOT NULL DEFAULT now(),
  UNIQUE (subsetor_id, slug)
);

-- 2. Seed da taxonomia B3 (setores, subsetores, segmentos).
-- Seed: setores B3 (10 + Outros).
INSERT INTO public.setores (id, nome, slug, fonte) VALUES (1, 'Bens Industriais', 'bens-industriais', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.setores (id, nome, slug, fonte) VALUES (2, 'Comunicações', 'comunicacoes', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.setores (id, nome, slug, fonte) VALUES (3, 'Consumo Cíclico', 'consumo-ciclico', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.setores (id, nome, slug, fonte) VALUES (4, 'Consumo não Cíclico', 'consumo-nao-ciclico', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.setores (id, nome, slug, fonte) VALUES (5, 'Financeiro', 'financeiro', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.setores (id, nome, slug, fonte) VALUES (6, 'Materiais Básicos', 'materiais-basicos', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.setores (id, nome, slug, fonte) VALUES (7, 'Petróleo, Gás e Biocombustíveis', 'petroleo-gas-e-biocombustiveis', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.setores (id, nome, slug, fonte) VALUES (8, 'Saúde', 'saude', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.setores (id, nome, slug, fonte) VALUES (9, 'Tecnologia da Informação', 'tecnologia-da-informacao', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.setores (id, nome, slug, fonte) VALUES (10, 'Utilidade Pública', 'utilidade-publica', 'B3') ON CONFLICT DO NOTHING;
-- Seed: subsetores B3.
INSERT INTO public.subsetores (id, setor_id, nome, slug, fonte) VALUES (101, 1, 'Material de Transporte', 'material-de-transporte', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.subsetores (id, setor_id, nome, slug, fonte) VALUES (102, 1, 'Máquinas e Equipamentos', 'maquinas-e-equipamentos', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.subsetores (id, setor_id, nome, slug, fonte) VALUES (103, 1, 'Serviços', 'servicos', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.subsetores (id, setor_id, nome, slug, fonte) VALUES (104, 1, 'Transporte', 'transporte', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.subsetores (id, setor_id, nome, slug, fonte) VALUES (105, 2, 'Telecomunicações', 'telecomunicacoes', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.subsetores (id, setor_id, nome, slug, fonte) VALUES (106, 3, 'Comércio', 'comercio', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.subsetores (id, setor_id, nome, slug, fonte) VALUES (107, 3, 'Construção Civil', 'construcao-civil', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.subsetores (id, setor_id, nome, slug, fonte) VALUES (108, 3, 'Diversos', 'diversos', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.subsetores (id, setor_id, nome, slug, fonte) VALUES (109, 3, 'Tecidos, Vestuário e Calçados', 'tecidos-vestuario-e-calcados', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.subsetores (id, setor_id, nome, slug, fonte) VALUES (110, 4, 'Agropecuária', 'agropecuaria', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.subsetores (id, setor_id, nome, slug, fonte) VALUES (111, 4, 'Alimentos Processados', 'alimentos-processados', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.subsetores (id, setor_id, nome, slug, fonte) VALUES (112, 4, 'Bebidas', 'bebidas', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.subsetores (id, setor_id, nome, slug, fonte) VALUES (113, 4, 'Comércio e Distribuição', 'comercio-e-distribuicao', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.subsetores (id, setor_id, nome, slug, fonte) VALUES (114, 4, 'Produtos de Uso Pessoal e de Limpeza', 'produtos-de-uso-pessoal-e-de-limpeza', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.subsetores (id, setor_id, nome, slug, fonte) VALUES (115, 5, 'Exploração de Imóveis', 'exploracao-de-imoveis', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.subsetores (id, setor_id, nome, slug, fonte) VALUES (116, 5, 'Holdings Diversificadas', 'holdings-diversificadas', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.subsetores (id, setor_id, nome, slug, fonte) VALUES (117, 5, 'Intermediários Financeiros', 'intermediarios-financeiros', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.subsetores (id, setor_id, nome, slug, fonte) VALUES (118, 5, 'Previdência e Seguros', 'previdencia-e-seguros', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.subsetores (id, setor_id, nome, slug, fonte) VALUES (119, 5, 'Serviços Financeiros Diversos', 'servicos-financeiros-diversos', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.subsetores (id, setor_id, nome, slug, fonte) VALUES (120, 6, 'Madeira e Papel', 'madeira-e-papel', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.subsetores (id, setor_id, nome, slug, fonte) VALUES (121, 6, 'Mineração', 'mineracao', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.subsetores (id, setor_id, nome, slug, fonte) VALUES (122, 6, 'Químicos', 'quimicos', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.subsetores (id, setor_id, nome, slug, fonte) VALUES (123, 6, 'Siderurgia e Metalurgia', 'siderurgia-e-metalurgia', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.subsetores (id, setor_id, nome, slug, fonte) VALUES (124, 7, 'Petróleo, Gás e Biocombustíveis', 'petroleo-gas-e-biocombustiveis', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.subsetores (id, setor_id, nome, slug, fonte) VALUES (125, 8, 'Comércio e Distribuição', 'comercio-e-distribuicao', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.subsetores (id, setor_id, nome, slug, fonte) VALUES (126, 8, 'Medicamentos e Outros Produtos', 'medicamentos-e-outros-produtos', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.subsetores (id, setor_id, nome, slug, fonte) VALUES (127, 8, 'Serv.Méd.Hospit., Análises e Diagnósticos', 'serv-med-hospit-analises-e-diagnosticos', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.subsetores (id, setor_id, nome, slug, fonte) VALUES (128, 9, 'Computadores e Equipamentos', 'computadores-e-equipamentos', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.subsetores (id, setor_id, nome, slug, fonte) VALUES (129, 9, 'Programas e Serviços', 'programas-e-servicos', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.subsetores (id, setor_id, nome, slug, fonte) VALUES (130, 10, 'Energia Elétrica', 'energia-eletrica', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.subsetores (id, setor_id, nome, slug, fonte) VALUES (131, 10, 'Água e Saneamento', 'agua-e-saneamento', 'B3') ON CONFLICT DO NOTHING;
-- Seed: segmentos B3.
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1001, 101, 'Material Aeronáutico e de Defesa', 'material-aeronautico-e-de-defesa', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1002, 101, 'Material Rodoviário', 'material-rodoviario', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1003, 102, 'Motores, Compressores e Outros', 'motores-compressores-e-outros', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1004, 103, 'Serviços Diversos', 'servicos-diversos', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1005, 104, 'Exploração de Rodovias', 'exploracao-de-rodovias', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1006, 104, 'Transporte Aéreo', 'transporte-aereo', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1007, 104, 'Transporte Ferroviário', 'transporte-ferroviario', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1008, 105, 'Telecomunicações', 'telecomunicacoes', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1009, 106, 'Eletrodomésticos', 'eletrodomesticos', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1010, 106, 'Produtos Diversos', 'produtos-diversos', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1011, 106, 'Tecidos, Vestuário e Calçados', 'tecidos-vestuario-e-calcados', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1012, 107, 'Incorporações', 'incorporacoes', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1013, 108, 'Aluguel de carros', 'aluguel-de-carros', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1014, 108, 'Serviços Educacionais', 'servicos-educacionais', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1015, 109, 'Acessórios', 'acessorios', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1016, 109, 'Calçados', 'calcados', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1017, 110, 'Agricultura', 'agricultura', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1018, 111, 'Carnes e Derivados', 'carnes-e-derivados', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1019, 112, 'Cervejas e Refrigerantes', 'cervejas-e-refrigerantes', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1020, 113, 'Alimentos', 'alimentos', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1021, 114, 'Produtos de Cuidado Pessoal', 'produtos-de-cuidado-pessoal', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1022, 115, 'Exploração de Imóveis', 'exploracao-de-imoveis', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1023, 115, 'Intermediação Imobiliária', 'intermediacao-imobiliaria', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1024, 116, 'Holdings Diversificadas', 'holdings-diversificadas', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1025, 117, 'Bancos', 'bancos', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1026, 118, 'Corretoras de Seguros', 'corretoras-de-seguros', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1027, 118, 'Seguradoras', 'seguradoras', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1028, 119, 'Serviços Financeiros Diversos', 'servicos-financeiros-diversos', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1029, 120, 'Papel e Celulose', 'papel-e-celulose', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1030, 121, 'Minerais Metálicos', 'minerais-metalicos', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1031, 122, 'Fertilizantes e Defensivos', 'fertilizantes-e-defensivos', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1032, 122, 'Petroquímicos', 'petroquimicos', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1033, 123, 'Siderurgia', 'siderurgia', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1034, 124, 'Exploração, Refino e Distribuição', 'exploracao-refino-e-distribuicao', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1035, 125, 'Medicamentos e Outros Produtos', 'medicamentos-e-outros-produtos', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1036, 126, 'Medicamentos e Outros Produtos', 'medicamentos-e-outros-produtos', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1037, 127, 'Serv.Méd.Hospit., Análises e Diagnósticos', 'serv-med-hospit-analises-e-diagnosticos', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1038, 128, 'Computadores e Equipamentos', 'computadores-e-equipamentos', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1039, 129, 'Programas e Serviços', 'programas-e-servicos', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1040, 130, 'Energia Elétrica', 'energia-eletrica', 'B3') ON CONFLICT DO NOTHING;
INSERT INTO public.segmentos (id, subsetor_id, nome, slug, fonte) VALUES (1041, 131, 'Água e Saneamento', 'agua-e-saneamento', 'B3') ON CONFLICT DO NOTHING;

-- 3. Classificação B3 por empresa (raiz de 4 letras).
CREATE TABLE IF NOT EXISTS public.classificacao_b3_empresas (
  raiz character varying(4) PRIMARY KEY,
  setor_id integer NOT NULL REFERENCES public.setores (id),
  subsetor_id integer NOT NULL REFERENCES public.subsetores (id),
  segmento_id integer NOT NULL REFERENCES public.segmentos (id),
  fonte character varying NOT NULL DEFAULT 'B3',
  atualizado_em timestamp without time zone NOT NULL DEFAULT now()
);

-- Classificação B3 por empresa (raiz).
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('ABCB', 5, 117, 1025, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('ABEV', 4, 112, 1019, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('ALOS', 5, 115, 1022, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('ASAI', 4, 113, 1020, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('AZUL', 1, 104, 1006, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('B3SA', 5, 119, 1028, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('BAZA', 5, 117, 1025, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('BBAS', 5, 117, 1025, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('BBDC', 5, 117, 1025, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('BBSE', 5, 118, 1027, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('BEEF', 4, 111, 1018, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('BEES', 5, 117, 1025, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('BGIP', 5, 117, 1025, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('BLAU', 8, 126, 1036, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('BMGB', 5, 117, 1025, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('BPAC', 5, 117, 1025, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('BRKM', 6, 122, 1032, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('BRSR', 5, 117, 1025, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('CAMB', 3, 109, 1016, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('CCRO', 1, 104, 1005, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('CEAB', 3, 106, 1011, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('CEEB', 10, 130, 1040, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('CLSC', 10, 130, 1040, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('CMIG', 10, 130, 1040, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('CPLE', 10, 130, 1040, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('CRFB', 4, 113, 1020, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('CSED', 3, 108, 1014, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('CSMG', 10, 131, 1041, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('CSNA', 6, 123, 1033, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('CSUD', 5, 119, 1028, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('CXSE', 5, 118, 1027, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('CYRE', 3, 107, 1012, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('DEXP', 6, 122, 1032, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('DIRR', 3, 107, 1012, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('EGIE', 10, 130, 1040, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('ELET', 10, 130, 1040, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('EMBJ', 1, 101, 1001, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('EMBR', 1, 101, 1001, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('ENEV', 10, 130, 1040, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('EQTL', 10, 130, 1040, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('EVEN', 3, 107, 1012, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('EZTC', 3, 107, 1012, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('FIQE', 2, 105, 1008, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('FLRY', 8, 127, 1037, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('GGBR', 6, 123, 1033, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('GRND', 3, 109, 1016, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('HAPV', 8, 127, 1037, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('IGTI', 5, 115, 1022, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('INTB', 9, 128, 1038, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('ISAE', 10, 130, 1040, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('ITSA', 5, 116, 1024, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('ITUB', 5, 117, 1025, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('JBSS', 4, 111, 1018, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('JHSF', 3, 107, 1012, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('KLBN', 6, 120, 1029, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('LAVV', 3, 107, 1012, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('LOGG', 5, 115, 1022, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('LPSB', 5, 115, 1023, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('LREN', 3, 106, 1011, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('MDNE', 3, 107, 1012, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('MELK', 3, 107, 1012, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('MGLU', 3, 106, 1009, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('MOVI', 3, 108, 1013, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('MRFG', 4, 111, 1018, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('MRVE', 3, 107, 1012, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('MULT', 5, 115, 1022, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('NTCO', 4, 114, 1021, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('PCAR', 4, 113, 1020, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('PETR', 7, 124, 1034, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('PETZ', 3, 106, 1010, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('PFRM', 8, 125, 1035, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('PINE', 5, 117, 1025, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('PLPL', 3, 107, 1012, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('POMO', 1, 101, 1002, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('PRIO', 7, 124, 1034, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('PSSA', 5, 118, 1027, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('RADL', 8, 125, 1035, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('RAIL', 1, 104, 1007, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('RAIZ', 7, 124, 1034, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('RDOR', 8, 127, 1037, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('RECV', 7, 124, 1034, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('RENT', 3, 108, 1013, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('RIAA', 3, 106, 1011, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('RSUL', 1, 101, 1002, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('SANB', 5, 117, 1025, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('SAPR', 10, 131, 1041, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('SBFG', 3, 106, 1010, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('SBSP', 10, 131, 1041, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('SEER', 3, 108, 1014, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('SHUL', 1, 102, 1003, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('SLCE', 4, 110, 1017, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('SUZB', 6, 120, 1029, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('TAEE', 10, 130, 1040, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('TEND', 3, 107, 1012, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('TIMS', 2, 105, 1008, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('TOTS', 9, 129, 1039, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('TRIS', 3, 107, 1012, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('UGPA', 7, 124, 1034, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('VALE', 6, 121, 1030, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('VBBR', 7, 124, 1034, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('VITT', 6, 122, 1031, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('VIVA', 3, 109, 1015, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('VIVT', 2, 105, 1008, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('VLID', 1, 103, 1004, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('VULC', 3, 109, 1016, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('WEGE', 1, 102, 1003, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('WIZC', 5, 118, 1026, 'B3') ON CONFLICT (raiz) DO NOTHING;
INSERT INTO public.classificacao_b3_empresas (raiz, setor_id, subsetor_id, segmento_id, fonte) VALUES ('YDUQ', 3, 108, 1014, 'B3') ON CONFLICT (raiz) DO NOTHING;

-- 4. Backfill dos 22 nomes (só onde o nome está ausente) e correções de dados.
-- Backfill: nomes das 22 ações (só onde o nome está ausente).
UPDATE public.ativos_catalogo SET nome_emissor = 'SENDAS DISTRIBUIDORA S.A.' WHERE ticker = 'ASAI3' AND nome_emissor IS NULL;
UPDATE public.ativos_catalogo SET nome_emissor = 'AZUL S.A.' WHERE ticker = 'AZUL4' AND nome_emissor IS NULL;
UPDATE public.ativos_catalogo SET nome_emissor = 'BRASKEM S.A.' WHERE ticker = 'BRKM5' AND nome_emissor IS NULL;
UPDATE public.ativos_catalogo SET nome_emissor = 'CCR S.A.' WHERE ticker = 'CCRO3' AND nome_emissor IS NULL;
UPDATE public.ativos_catalogo SET nome_emissor = 'CIA PARANAENSE DE ENERGIA - COPEL' WHERE ticker = 'CPLE6' AND nome_emissor IS NULL;
UPDATE public.ativos_catalogo SET nome_emissor = 'ATACADAO S.A.' WHERE ticker = 'CRFB3' AND nome_emissor IS NULL;
UPDATE public.ativos_catalogo SET nome_emissor = 'COMPANHIA SIDERURGICA NACIONAL' WHERE ticker = 'CSNA3' AND nome_emissor IS NULL;
UPDATE public.ativos_catalogo SET nome_emissor = 'CENTRAIS ELET BRAS S.A. - ELETROBRAS' WHERE ticker = 'ELET3' AND nome_emissor IS NULL;
UPDATE public.ativos_catalogo SET nome_emissor = 'EMBRAER S.A.' WHERE ticker = 'EMBR3' AND nome_emissor IS NULL;
UPDATE public.ativos_catalogo SET nome_emissor = 'HAPVIDA PARTICIPACOES E INVESTIMENTOS S.A.' WHERE ticker = 'HAPV3' AND nome_emissor IS NULL;
UPDATE public.ativos_catalogo SET nome_emissor = 'IGUATEMI S.A.' WHERE ticker = 'IGTI11' AND nome_emissor IS NULL;
UPDATE public.ativos_catalogo SET nome_emissor = 'JBS S.A.' WHERE ticker = 'JBSS3' AND nome_emissor IS NULL;
UPDATE public.ativos_catalogo SET nome_emissor = 'MAGAZINE LUIZA S.A.' WHERE ticker = 'MGLU3' AND nome_emissor IS NULL;
UPDATE public.ativos_catalogo SET nome_emissor = 'MARFRIG GLOBAL FOODS S.A.' WHERE ticker = 'MRFG3' AND nome_emissor IS NULL;
UPDATE public.ativos_catalogo SET nome_emissor = 'MRV ENGENHARIA E PARTICIPACOES S.A.' WHERE ticker = 'MRVE3' AND nome_emissor IS NULL;
UPDATE public.ativos_catalogo SET nome_emissor = 'NATURA &CO HOLDING S.A.' WHERE ticker = 'NTCO3' AND nome_emissor IS NULL;
UPDATE public.ativos_catalogo SET nome_emissor = 'CIA BRASILEIRA DE DISTRIBUICAO' WHERE ticker = 'PCAR3' AND nome_emissor IS NULL;
UPDATE public.ativos_catalogo SET nome_emissor = 'PET CENTER COMERCIO E PARTICIPACOES S.A.' WHERE ticker = 'PETZ3' AND nome_emissor IS NULL;
UPDATE public.ativos_catalogo SET nome_emissor = 'RAIZEN S.A.' WHERE ticker = 'RAIZ4' AND nome_emissor IS NULL;
UPDATE public.ativos_catalogo SET nome_emissor = 'SLC AGRICOLA S.A.' WHERE ticker = 'SLCE3' AND nome_emissor IS NULL;
UPDATE public.ativos_catalogo SET nome_emissor = 'VIVARA PARTICIPACOES S.A.' WHERE ticker = 'VIVA3' AND nome_emissor IS NULL;
UPDATE public.ativos_catalogo SET nome_emissor = 'YDUQS PARTICIPACOES S.A.' WHERE ticker = 'YDUQ3' AND nome_emissor IS NULL;
-- CRFB3 tinha o CNPJ da GOL no catálogo; o correto (Atacadão) é 75.315.333/0001-09.
UPDATE public.ativos_catalogo SET cnpj = '75315333000109' WHERE ticker = 'CRFB3' AND cnpj IS DISTINCT FROM '75315333000109';
-- Placeholders em public.empresas (o nome era o próprio código).
UPDATE public.empresas SET nome = 'COMPANHIA SIDERURGICA NACIONAL' WHERE raiz = 'CSNA' AND nome = 'CSNA';
UPDATE public.empresas SET nome = 'RAIZEN S.A.' WHERE raiz = 'RAIZ' AND nome = 'RAIZ';

-- 5. View consolidada: corpo idêntico ao da versão canônica (a que estava no
-- ar em produção em 10/12/2026, conferido em pg_views) + JOIN com a taxonomia
-- B3. Para ações, `setor` passa a ser o Setor B3 (com fallback para o rótulo
-- original quando a empresa não tem classificação); `subsetor` e `segmento`
-- são os níveis B3. Para FIIs, nada muda (setor/family/segment continuam
-- vindos da evidência ou do mapeamento por setor). As colunas anteriores
-- permanecem na mesma ordem; subsetor/segmento entram depois de
-- classification_status. O frontend lê ticker, asset_type, nome, cnpj, setor,
-- subsetor, segmento, fonte, atualizado_em, family, segment,
-- classification_status.
CREATE OR REPLACE VIEW carteira_api.catalogo_ativos AS
SELECT a.ticker, a.asset_type, a.nome, a.cnpj,
  CASE WHEN a.asset_type = 'acao' THEN COALESCE(b3setor.nome, a.setor)
       ELSE COALESCE(doc.segmento, a.setor) END AS setor, a.fonte, a.atualizado_em,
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
       ELSE 'Classificação preliminar do catálogo' END AS classification_status,
  CASE WHEN a.asset_type = 'acao' THEN b3subsetor.nome END AS subsetor,
  CASE WHEN a.asset_type = 'acao' THEN b3segmento.nome END AS segmento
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
) doc ON TRUE
LEFT JOIN public.classificacao_b3_empresas class_b3
  ON class_b3.raiz = substring(a.ticker FROM '^([A-Z0-9]{4})')
  AND a.asset_type = 'acao'
LEFT JOIN public.setores b3setor ON b3setor.id = class_b3.setor_id
LEFT JOIN public.subsetores b3subsetor ON b3subsetor.id = class_b3.subsetor_id
LEFT JOIN public.segmentos b3segmento ON b3segmento.id = class_b3.segmento_id;

-- A forma antiga de catalogo_filtros tinha 4 colunas (asset_type, setor,
-- family, segment); a nova tem 6, com subsetor/segmento no meio.
-- CREATE OR REPLACE VIEW não permite inserir colunas no meio de uma view
-- existente (só acrescentar no fim) e falharia com
-- "cannot change name of view column "family" to "subsetor"".
-- Por isso: DROP + CREATE.
DROP VIEW IF EXISTS carteira_api.catalogo_filtros;
CREATE VIEW carteira_api.catalogo_filtros AS
SELECT DISTINCT asset_type, setor, subsetor, segmento, family, segment FROM carteira_api.catalogo_ativos;

GRANT SELECT ON carteira_api.catalogo_ativos, carteira_api.catalogo_filtros TO authenticated;

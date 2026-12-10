"""Garante que carteira_api.catalogo_ativos tenha uma só definição.

Regressão do item ALTO da auditoria de 08/12/2026 ("três versões da view
catalogo_ativos se contradizem"): em 04/12/2026 existiam 3 arquivos em
neon/migrations/ redefinindo a mesma view, sem número de ordem. O arquivo
"paginado" apagava o JOIN com as evidências documentais e fixava o status
em "Classificação preliminar do catálogo"; aplicado por último (é o último
em ordem alfabética), ele faria a classificação com evidência sumir da tela.
A correção consolidou tudo em 20261210_catalogo_ativos.sql e este teste
impede que uma segunda definição volte a existir.
"""

import unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
MIGRATIONS = RAIZ / "neon" / "migrations"
CONSOLIDADO = "20261210_catalogo_ativos.sql"
LEGADAS = [
    "20261204_catalogo_evidencias.sql",
    "20261204_catalogo_evidencias_canonicas.sql",
    "20261204_catalogo_paginado.sql",
]
COLUNAS = [
    "a.ticker,", "a.asset_type,", "a.nome,", "a.cnpj,", "AS setor,",
    "a.fonte,", "a.atualizado_em,", "END AS family,",
    "END AS segment,", "END AS classification_status",
]


def _texto(caminho):
    return caminho.read_text(encoding="utf-8")


def _em_ordem(texto, trechos):
    pos = -1
    for trecho in trechos:
        novo = texto.find(trecho, pos + 1)
        if novo < 0:
            return False
        pos = novo
    return True


class TestCatalogoAtivos(unittest.TestCase):
    def setUp(self):
        self.sql = _texto(MIGRATIONS / CONSOLIDADO)

    def test_uma_so_definicao_de_catalogo_ativos(self):
        definicoes = [
            f.name
            for f in MIGRATIONS.glob("*.sql")
            if "CREATE OR REPLACE VIEW carteira_api.catalogo_ativos" in _texto(f)
        ]
        self.assertEqual(definicoes, [CONSOLIDADO])

    def test_arquivos_legados_removidos(self):
        for nome in LEGADAS:
            self.assertFalse((MIGRATIONS / nome).exists(), nome)

    def test_definicao_mantem_join_de_evidencias(self):
        self.assertIn("public.evidencias_taxonomia_ativos", self.sql)
        self.assertIn("public.documentos_qualitativos", self.sql)
        self.assertIn("e.aplicado IS TRUE", self.sql)
        self.assertIn("d.tipo_documento = 'Relatorio Gerencial'", self.sql)
        self.assertIn("d.status_processamento = 'SALVO_DRIVE'", self.sql)

    def test_definicao_mantem_segmento_canonico(self):
        self.assertIn("CASE doc.segmento", self.sql)
        self.assertIn("WHEN 'CRI' THEN 'Recebíveis (CRI)'", self.sql)

    def test_status_depende_de_evidencia_e_nao_e_fixo(self):
        self.assertIn(
            "CASE WHEN doc.documento_id IS NOT NULL THEN "
            "'Classificação com evidência de relatório gerencial'",
            self.sql)
        self.assertNotIn(
            "'Classificação preliminar do catálogo'::text "
            "AS classification_status",
            self.sql)

    def test_catalogo_filtros_e_grants_presentes(self):
        self.assertIn(
            "CREATE OR REPLACE VIEW carteira_api.catalogo_filtros AS",
            self.sql)
        self.assertIn(
            "SELECT DISTINCT asset_type, setor, family, segment "
            "FROM carteira_api.catalogo_ativos",
            self.sql)
        self.assertIn(
            "GRANT SELECT ON carteira_api.catalogo_ativos, "
            "carteira_api.catalogo_filtros TO authenticated;",
            self.sql)

    def test_colunas_da_view_nao_mudam(self):
        self.assertTrue(_em_ordem(self.sql, COLUNAS))


if __name__ == "__main__":
    unittest.main()

"""Garante que carteira_api.catalogo_ativos tenha uma só definição e que a
taxonomia B3 de setores esteja completa.

Regressão do item ALTO da auditoria de 08/12/2026 ("três versões da view
catalogo_ativos se contradizem"): em 04/12/2026 existiam 3 arquivos em
neon/migrations/ redefinindo a mesma view, sem número de ordem. O arquivo
"paginado" apagava o JOIN com as evidências documentais e fixava o status
em "Classificação preliminar do catálogo"; aplicado por último (é o último
em ordem alfabética), ele faria a classificação com evidência sumir da tela.
A correção consolidou tudo em 20261210_catalogo_ativos.sql e este teste
impede que uma segunda definição volte a existir.

A mesma migration (20261210_catalogo_ativos.sql) trouxe a taxonomia B3 em
3 níveis (Setor → Subsetor → Segmento), substituindo os rótulos planos da
CVM (SETOR_ATIV): o `setor` das ações na view passa a ser o Setor B3 e a
view expõe também `subsetor` e `segmento`. Os testes de taxonomia abaixo
travam a cobertura (108 prefixos de ticker) e o backfill dos 22 nomes que faltavam.
"""

import re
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
SETORES_B3 = [
    "Bens Industriais",
    "Comunicações",
    "Consumo Cíclico",
    "Consumo não Cíclico",
    "Financeiro",
    "Materiais Básicos",
    "Petróleo, Gás e Biocombustíveis",
    "Saúde",
    "Tecnologia da Informação",
    "Utilidade Pública",
]
# 22 ações que estavam sem nome no catálogo (nome_emissor NULL, fonte config).
SEM_NOME = [
    "ASAI3", "AZUL4", "BRKM5", "CCRO3", "CPLE6", "CRFB3", "CSNA3", "ELET3",
    "EMBR3", "HAPV3", "IGTI11", "JBSS3", "MGLU3", "MRFG3", "MRVE3",
    "NTCO3", "PCAR3", "PETZ3", "RAIZ4", "SLCE3", "VIVA3", "YDUQ3",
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

    def test_definicao_vigente_de_catalogo_ativos_e_a_mais_recente(self):
        # 20261210 consolidou a view; 20261211 (item 49) redefine com a
        # precedência manual > evidência > mandato. Nenhuma outra pode
        # redefinir: a vigente é sempre a de maior data no nome.
        definicoes = sorted(
            f.name
            for f in MIGRATIONS.glob("*.sql")
            if "CREATE OR REPLACE VIEW carteira_api.catalogo_ativos" in _texto(f)
        )
        self.assertEqual(
            definicoes,
            [CONSOLIDADO, "20261211_classificacao_fiis.sql"])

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
        # A forma antiga tinha 4 colunas e a nova tem 6, com subsetor/
        # segmento no meio: CREATE OR REPLACE falharia com "cannot change
        # name of view column" (defeito encontrado no ensaio da migration
        # em 10/12/2026). Por isso a migration usa DROP + CREATE.
        self.assertIn(
            "DROP VIEW IF EXISTS carteira_api.catalogo_filtros;",
            self.sql)
        self.assertIn(
            "CREATE VIEW carteira_api.catalogo_filtros AS",
            self.sql)
        self.assertIn(
            "SELECT DISTINCT asset_type, setor, subsetor, segmento, family, "
            "segment FROM carteira_api.catalogo_ativos",
            self.sql)
        self.assertIn(
            "GRANT SELECT ON carteira_api.catalogo_ativos, "
            "carteira_api.catalogo_filtros TO authenticated;",
            self.sql)

    def test_catalogo_filtros_usa_drop_create_e_nao_replace(self):
        # Trava o defeito do ensaio: CREATE OR REPLACE VIEW não permite
        # inserir colunas no meio de uma view existente (só acrescentar
        # no fim). O DROP tem que vir antes do CREATE.
        self.assertNotIn(
            "CREATE OR REPLACE VIEW carteira_api.catalogo_filtros",
            self.sql)
        drop = self.sql.find(
            "DROP VIEW IF EXISTS carteira_api.catalogo_filtros;")
        create = self.sql.find("CREATE VIEW carteira_api.catalogo_filtros AS")
        self.assertGreater(drop, -1)
        self.assertGreater(create, drop)

    def test_colunas_da_view_nao_mudam(self):
        self.assertTrue(_em_ordem(self.sql, COLUNAS))

    def test_taxonomia_b3_tem_os_10_setores(self):
        for setor in SETORES_B3:
            self.assertIn("'%s'" % setor, self.sql, setor)

    def test_view_expoe_subsetor_e_segmento_b3(self):
        self.assertIn("public.classificacao_b3_empresas", self.sql)
        self.assertIn("AS subsetor,", self.sql)
        self.assertIn("AS segmento", self.sql)
        self.assertIn("COALESCE(b3setor.nome, a.setor)", self.sql)

    def test_classificacao_cobre_todos_os_prefixos(self):
        # 108 prefixos para 107 empresas: EMBJ3 e EMBR3 são a mesma
        # empresa (Embraer, mesmo CNPJ) e cada prefixo precisa de linha,
        # pois a view casa a classificação pelo prefixo do ticker.
        raizes = re.findall(
            r"INSERT INTO public\.classificacao_b3_empresas "
            r"\(raiz, setor_id, subsetor_id, segmento_id, fonte\) "
            r"VALUES \('([A-Z0-9]{4})',",
            self.sql)
        self.assertEqual(len(raizes), 108)
        self.assertEqual(len(set(raizes)), 108)

    def test_backfill_cobre_os_22_nomes(self):
        for ticker in SEM_NOME:
            self.assertIn(
                "ticker = '%s' AND nome_emissor IS NULL" % ticker,
                self.sql, ticker)

    def test_backfill_nao_copia_cnpj_errado_do_crfb3(self):
        # CRFB3 tinha o CNPJ da GOL no catálogo; o backfill corrige o CNPJ
        # e nunca deve copiar o valor errado (06164253000187).
        self.assertIn("ticker = 'CRFB3'", self.sql)
        self.assertNotIn("06164253000187", self.sql)


PROVENTOS = "20261210_proventos.sql"


class TestProventosMigration(unittest.TestCase):
    def setUp(self):
        self.sql = _texto(MIGRATIONS / PROVENTOS)

    def test_proventos_usa_drop_create_e_nao_replace(self):
        # Trava o defeito da aplicação em 10/12/2026: produção já tinha
        # uma view carteira_api.proventos de 10 colunas; a nova tem 12
        # (renomeia classe → asset_type, insere nome, reordena).
        # CREATE OR REPLACE VIEW não permite renomear/reordenar/inserir
        # colunas no meio — falhou com 42P16. O DROP tem que vir antes
        # do CREATE.
        self.assertNotIn(
            "CREATE OR REPLACE VIEW carteira_api.proventos",
            self.sql)
        drop = self.sql.find("DROP VIEW IF EXISTS carteira_api.proventos;")
        create = self.sql.find("CREATE VIEW carteira_api.proventos AS")
        self.assertGreater(drop, -1)
        self.assertGreater(create, drop)


if __name__ == "__main__":
    unittest.main()


class TestClassificacaoFiis20261211(unittest.TestCase):
    """Item 49: segmento de atuação não prova Papel/Tijolo."""

    def setUp(self):
        self.sql = _texto(MIGRATIONS / "20261211_classificacao_fiis.sql")

    def test_precedencia_manual_evidencia_mandato(self):
        self.assertIn("public.sobreposicoes_manuais_ativos", self.sql)
        self.assertIn("s.bloqueado IS TRUE", self.sql)
        self.assertIn(
            "COALESCE(manual.classe::text, doc.classe::text", self.sql)
        self.assertIn("WHEN 'CRI' THEN 'Papel'", self.sql)
        self.assertIn("WHEN 'Cotas de FIIs' THEN 'FOF'", self.sql)
        self.assertIn("WHEN 'Misto' THEN 'Híbrido'", self.sql)
        self.assertIn("ELSE 'Em revisão'", self.sql)

    def test_segmento_fisico_nao_vira_tijolo(self):
        self.assertNotIn("WHEN 'Logística' THEN 'Tijolo'", self.sql)
        self.assertNotIn("WHEN 'Shoppings' THEN 'Tijolo'", self.sql)
        self.assertNotIn("THEN 'Multissegmento'", self.sql)

    def test_evidencia_sem_documento_conta(self):
        # Catálogo verificado/composição CVM gravam evidência com
        # documento_id NULL; a view não pode exigir gerencial no Drive.
        self.assertIn("public.evidencias_taxonomia_ativos", self.sql)
        self.assertIn("e.aplicado IS TRUE", self.sql)
        self.assertNotIn("Relatorio Gerencial", self.sql)
        self.assertIn("Classificação verificada pelo robô", self.sql)

    def test_colunas_e_grants_preservados(self):
        self.assertTrue(_em_ordem(self.sql, COLUNAS))
        self.assertIn(
            "GRANT SELECT ON carteira_api.catalogo_ativos, "
            "carteira_api.catalogo_filtros TO authenticated;", self.sql)

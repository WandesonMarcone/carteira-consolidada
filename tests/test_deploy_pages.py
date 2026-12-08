"""Garante que o PWA da carteira seja publicado no GitHub Pages.

Regressao do item 37 ("manifest e sw.js 404"): o workflow de deploy
montava o _site so com index.html, config.js e assets/, entao o
manifest.webmanifest (referenciado pelo index.html) e o sw.js
(registrado pelo assets/pwa.js) existiam no repo mas nunca chegavam
ao site publicado.
"""

import unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
WORKFLOW = RAIZ / ".github/workflows/deploy-pages.yml"


def _texto(caminho):
    return caminho.read_text(encoding="utf-8")


class TestDeployPages(unittest.TestCase):
    def test_deploy_copia_manifest_e_service_worker(self):
        deploy = _texto(WORKFLOW)
        linhas_cp = [
            linha
            for linha in deploy.splitlines()
            if linha.strip().startswith("cp index.html")
        ]
        self.assertEqual(len(linhas_cp), 1)
        self.assertIn("manifest.webmanifest", linhas_cp[0])
        self.assertIn("sw.js", linhas_cp[0])

    def test_arquivos_pwa_existem_na_raiz(self):
        self.assertTrue((RAIZ / "manifest.webmanifest").is_file())
        self.assertTrue((RAIZ / "sw.js").is_file())

    def test_index_referencia_manifest_existente(self):
        index = _texto(RAIZ / "index.html")
        self.assertIn("manifest.webmanifest", index)
        self.assertTrue((RAIZ / "manifest.webmanifest").is_file())

    def test_pwa_registra_service_worker_existente(self):
        pwa = _texto(RAIZ / "assets/pwa.js")
        self.assertIn("sw.js", pwa)
        self.assertTrue((RAIZ / "sw.js").is_file())


if __name__ == "__main__":
    unittest.main()

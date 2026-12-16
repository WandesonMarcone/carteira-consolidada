"""Biblioteca de CDN so com versao exata pinada (auditoria 15/12, item h).

``@supabase/supabase-js@2`` flutuante trocava a biblioteca de auth sozinho
a cada release 2.x, sem revisao. Todo import de CDN (esm.sh, unpkg,
jsdelivr) precisa trazer versao completa x.y.z.
"""
import re
import unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
CDN = re.compile(
    r"https://(?:esm\.sh|unpkg\.com|cdn\.jsdelivr\.net)/"
    r"(@[\w.-]+/[\w.-]+|[\w.-]+)@([^/\"'\s]+)"
)
VERSAO_EXATA = re.compile(r"^\d+\.\d+\.\d+$")


class TestCdnPinada(unittest.TestCase):
    def test_imports_cdn_com_versao_exata(self):
        infratores = []
        for caminho in sorted((RAIZ / "assets").glob("*.js")):
            texto = caminho.read_text(encoding="utf-8")
            for pacote, versao in CDN.findall(texto):
                if not VERSAO_EXATA.match(versao):
                    infratores.append(f"{caminho.name}: {pacote}@{versao}")
        self.assertEqual(
            infratores, [], "CDN sem versao exata: " + ", ".join(infratores)
        )


if __name__ == "__main__":
    unittest.main()

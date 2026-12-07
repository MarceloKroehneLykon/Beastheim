import hashlib
import json
from pathlib import Path
import re
import sys
import unicodedata
import unittest
from urllib.parse import unquote

from bs4 import BeautifulSoup
import markdown
from PIL import Image
import pymupdf
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parent.parent
FOLDER = ROOT / "guia_jogador"
sys.path.insert(0, str(ROOT))
from guia_jogador.montar_guia import GOD_IMAGES, KINGDOMS, sections
from guia_mestre.gerar_pdf import indexed_headings, locate_pages, with_pages


def compact(text):
    return re.sub(r"[\W_]+", "", unicodedata.normalize("NFKC", text).casefold())


def blocks(soup):
    return [node.get_text(" ", strip=True) for node in soup.select("p, li, th, td")
            if node.get_text(" ", strip=True)]


class PlayerGuideTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.source = (FOLDER / "guia_do_jogador.html").read_text(encoding="utf-8")
        cls.soup = BeautifulSoup(cls.source, "html.parser")
        cls.pdf_path = ROOT / "Beastheim-Guia-do-Jogador.pdf"
        cls.pdf = pymupdf.open(cls.pdf_path)
        cls.pdf_text = compact("".join(
            block[4] for page in cls.pdf for block in page.get_text("blocks")
            if 32 < block[1] and block[3] < page.rect.height - 32
        ))

    @classmethod
    def tearDownClass(cls):
        cls.pdf.close()

    def assert_coverage(self, expected, actual):
        for text in blocks(expected):
            with self.subTest(text=text[:100]):
                self.assertIn(compact(text), compact(actual.get_text()))
                self.assertIn(compact(text), self.pdf_text)

    def test_current_rules_cultures_and_all_devotion_combinations(self):
        self.assertEqual(len(self.soup.select("[data-people]")), 7)
        self.assertEqual(len(self.soup.select("[data-curse]")), 42)
        intro, rules = sections(ROOT / "racas.md")
        self.assert_coverage(BeautifulSoup(markdown.markdown(intro), "html.parser"), self.soup)
        self.assertEqual(len(self.soup.select("#tres-formas")), 1)
        self.assertNotIn("Uma pessoa, duas formas", self.source)
        _, cultures = sections(FOLDER / "povos.md")
        culture = dict(cultures)
        for title, body in rules[1:]:
            name = title.split(" — ")[1]
            slug = next(item[0] for item in KINGDOMS if item[1] == name)
            actual = self.soup.select_one(f'[data-people="{slug}"]')
            self.assert_coverage(BeautifulSoup(markdown.markdown(body), "html.parser"), actual)
            self.assert_coverage(BeautifulSoup(markdown.markdown(culture[name]), "html.parser"), actual)
        table = BeautifulSoup(markdown.markdown(rules[0][1], extensions=["tables"]), "html.parser")
        self.assert_coverage(table, self.soup)
        curses = BeautifulSoup(markdown.markdown((ROOT / "Deuses" / "maldicoes.md").read_text(encoding="utf-8"),
                                                extensions=["tables"]), "html.parser")
        for row in curses.select("tbody tr"):
            cells = row.select("td")
            name = cells[0].strong.get_text(strip=True)
            slug = next(item[0] for item in KINGDOMS if item[1] == name)
            deity = cells[1].get_text(strip=True)
            card = self.soup.select_one(f'[data-curse="{slug}:{deity}"]')
            effect = cells[4].get_text(" ", strip=True)
            self.assertIn(compact(effect), compact(card.get_text()))
            self.assertTrue(any(compact(effect) in compact(page.get_text()) for page in self.pdf),
                            f"Maldição dividida ou ausente: {name}/{deity}")

    def test_siphon_bite_optional_dark_caress_in_both_guides(self):
        baseline = "pode drenar 2d6 de seus Pontos de Vida (PV) ou Pontos de Mana (PM)"
        upgrade = ("Se possuir o poder Carícia Sombria, pode gastar 1 PM para aumentar "
                   "o dano e a drenagem de PV para 4d6, em vez de 2d6.")
        for html, pdf in (
            (FOLDER / "guia_do_jogador.html", self.pdf_path),
            (ROOT / "guia_mestre" / "guia_do_mestre.html",
             ROOT / "guia_mestre" / "Beastheim-Guia-do-Mestre.pdf"),
        ):
            soup = BeautifulSoup(html.read_text(encoding="utf-8"), "html.parser")
            bite = next(item for item in soup.select("li")
                        if item.strong and item.strong.get_text() == "Mordida Sifão:")
            text = bite.get_text(" ", strip=True)
            for expected in (baseline, upgrade, "A drenagem de PM permanece em 2d6."):
                self.assertIn(expected, text)
            with pymupdf.open(pdf) as document:
                self.assertTrue(any(compact(text) in compact(page.get_text()) for page in document),
                                f"Mordida Sifão ausente ou dividida: {pdf}")
            self.assertIn("sem custo de PM, salvo indicação contrária na habilidade", soup.get_text())

    def test_deities_public_history_myth_and_editorial_are_complete(self):
        intro, gods = sections(ROOT / "Deuses" / "deuses.md")
        self.assert_coverage(BeautifulSoup(markdown.markdown(intro), "html.parser"), self.soup)
        for title, body in gods:
            stem = GOD_IMAGES[title.split(",")[0]]
            self.assert_coverage(BeautifulSoup(markdown.markdown(body), "html.parser"),
                                 self.soup.find(id="deus-" + stem).parent)
        for path, anchor, split in (
            (ROOT / "Deuses" / "o_mito_de_origem_de_beastheim.md", "mito", None),
            (ROOT / "historia_e_ganchos_de_campanha_beastheim.md", "vinte-anos", "## Pontos-Chave"),
        ):
            text = path.read_text(encoding="utf-8")
            if split:
                text = text.split(split, 1)[0]
            self.assert_coverage(BeautifulSoup(markdown.markdown(text), "html.parser"),
                                 self.soup.find(id=anchor).parent)
        editorial = BeautifulSoup((FOLDER / "conteudo_editorial.html").read_text(encoding="utf-8"), "html.parser")
        self.assert_coverage(editorial, self.soup)

    def test_form_permissions_and_basic_movement_in_both_guides(self):
        expected = [
            ["Humana", "Sim", "Sim", "Não", "9 m"],
            ["Híbrida", "Sim", "Sim", "Sim", "9 m"],
            ["Animal", "Não", "Não", "Sim", "12 m"],
        ]
        for folder, html, pdf in (
            (FOLDER, "guia_do_jogador.html", self.pdf_path),
            (ROOT / "guia_mestre", "guia_do_mestre.html",
             ROOT / "guia_mestre" / "Beastheim-Guia-do-Mestre.pdf"),
        ):
            soup = BeautifulSoup((folder / html).read_text(encoding="utf-8"), "html.parser")
            tables = [table for table in soup.select("table")
                      if [cell.get_text() for cell in table.select("thead th")][:3]
                      == ["Forma", "Armas", "Magias"]]
            self.assertTrue(tables, html)
            with pymupdf.open(pdf) as document:
                page_texts = [compact(page.get_text()) for page in document]
                for table in tables:
                    self.assertEqual([[cell.get_text() for cell in row.select("td")]
                                      for row in table.select("tbody tr")], expected)
                    self.assertTrue(any(compact(table.get_text()) in page for page in page_texts),
                                    f"Tabela dividida ou ausente no PDF: {html}")
                if folder == FOLDER:
                    intro = soup.find(id="povos").parent
                    self.assertTrue(any(all(compact(text) in page for text in blocks(intro))
                                        for page in page_texts),
                                    "Resumo das formas e atributos dividido entre páginas.")
            self.assertNotIn("As habilidades identificadas como da forma animal continuam", soup.get_text())

    def test_reading_order_index_links_and_export_preservation(self):
        headings = indexed_headings(self.source)
        locations = locate_pages(self.pdf_path, headings)
        self.assertEqual(list(locations.values()), sorted(locations.values()))
        ordered = ["boas-vindas", "criacao", "atlas", "vinte-anos", "povos",
                   "povo-solaria", "deuses", "mito", "pronto-para-jogar"]
        pages = [locations[anchor] for anchor in ordered]
        self.assertTrue(all(left < right for left, right in zip(pages, pages[1:])))
        self.assertEqual(len(self.pdf.get_toc()), len(headings))
        ids = [node["id"] for node in self.soup.select("[id]")]
        self.assertEqual(len(ids), len(set(ids)))
        self.assertEqual(len(self.soup.select("#tres-formas")), 1)
        for node in self.soup.select("[data-page-ref]"):
            self.assertEqual(node.get_text(), str(locations[node["data-page-ref"]]))
        for node in self.soup.select("[href], img[src]"):
            target = node.get("href", node.get("src"))
            if target.startswith("#"):
                self.assertIn(target[1:], ids)
            elif not target.startswith(("https:", "http:")):
                self.assertTrue((FOLDER / unquote(target)).resolve().is_file(), target)
        changed = self.source.replace("Uma paz frágil.", "Texto editado manualmente.", 1)
        exported = with_pages(changed, headings, locations, toc_title="Sumário do jogador",
                              toc_intro="Páginas físicas.")
        self.assertIn("Texto editado manualmente.", exported)
        self.assertNotIn("Sumário do mestre", exported)
        with PdfReader(self.pdf_path) as reader:
            self.assertEqual(reader.metadata.title, "Beastheim — Guia do Jogador")

    def test_no_master_secrets_are_imported(self):
        text = self.soup.get_text(" ", strip=True)
        for secret in ("Dorian Vhal", "Trama de Eco", "Berço do Titã", "Segundo Sol",
                       "Tapeçaria da Subida", "Veias do Rei", "Centésimo Uivo",
                       "Catálogo dos Rostos Duplos", "Décima Hora", "Coração da Primeira Alvorada",
                       "Terras Altas", "Pontos-Chave para o Desenrolar"):
            self.assertNotIn(secret, text)
        self.assertIn("dois poderes diferentes", text)
        self.assertIn("não cria respostas mecânicas novas", text)

    def test_fourteen_new_images_embedded_with_standard_borders(self):
        originals = sorted((FOLDER / "ilustracoes").glob("*.png"))
        self.assertEqual(len(originals), 14)
        embedded = {hashlib.sha256(self.pdf.extract_image(xref)["image"]).hexdigest()
                    for page in self.pdf for xref, *_ in page.get_images()}
        for path in originals:
            with self.subTest(image=path.stem), Image.open(path) as image:
                self.assertEqual(image.size, (1536, 1024))
                for box in ((0, 0, 1536, 32), (0, 992, 1536, 1024),
                            (0, 0, 32, 1024), (1504, 0, 1536, 1024)):
                    self.assertEqual(image.crop(box).getextrema(), ((255, 255),) * 3)
                printed = FOLDER / "_print" / (path.stem + ".jpg")
                self.assertIn(hashlib.sha256(printed.read_bytes()).hexdigest(), embedded)

    def test_human_gods_cover_and_shared_surface_map(self):
        cover = self.soup.select_one("body > section.player-cover")
        self.assertIsNotNone(cover)
        self.assertIn("formas humanas", cover.img["alt"])
        self.assertNotIn("capa_original", self.source)
        for text in ("BEASTHEIM", "Guia do Jogador", "Três formas", *GOD_IMAGES):
            self.assertIn(text, self.pdf[0].get_text())
        printed = FOLDER / cover.img["src"]
        embedded = {hashlib.sha256(self.pdf.extract_image(xref)["image"]).hexdigest()
                    for xref, *_ in self.pdf[0].get_images()}
        self.assertIn(hashlib.sha256(printed.read_bytes()).hexdigest(), embedded)
        self.assertNotIn("GUIA DO JOGADOR", self.pdf[0].get_text())
        master = BeautifulSoup((ROOT / "guia_mestre" / "guia_do_mestre.html").read_text(encoding="utf-8"),
                               "html.parser")
        atlas = master.find(id="atlas").parent
        expected = {}
        for row in atlas.select("table")[0].select("tbody tr"):
            cells = row.select("td")
            name = cells[0].get_text().split(" / ")[0]
            if name != "Escória":
                expected[name] = cells[1].get_text()
        with Image.open(ROOT / "mapa-Beastheim-ilustrado.png") as source_map:
            labels = dict(json.loads(source_map.info["Reinos e capitais"]))
            self.assertEqual(labels, expected)
            self.assertEqual(len(labels), 6)
            self.assertNotIn("Escória", labels)
        player_map = self.soup.find(id="atlas").parent.select_one("figure.map img")
        master_map = atlas.select_one("figure.map img")
        self.assertEqual(player_map["src"], "_print/mapa-Beastheim-ilustrado.jpg")
        self.assertEqual(master_map["src"], player_map["src"])
        printed = FOLDER / player_map["src"]
        digest = hashlib.sha256(printed.read_bytes()).hexdigest()
        self.assertEqual(digest, hashlib.sha256((ROOT / "guia_mestre" / master_map["src"]).read_bytes()).hexdigest())
        embedded = {hashlib.sha256(self.pdf.extract_image(xref)["image"]).hexdigest()
                    for page in self.pdf for xref, *_ in page.get_images()}
        self.assertIn(digest, embedded, "Novo mapa ausente do PDF do jogador.")

    def test_no_blank_pages_clipped_text_or_white_page_margins(self):
        for index, page in enumerate(self.pdf):
            with self.subTest(page=index + 1):
                self.assertGreater(len(page.get_text().strip()), 30)
                if index > 0:
                    self.assertIn(f"— {index + 1} —", page.get_text())
                for word in page.get_text("words"):
                    self.assertGreaterEqual(word[0], -1, word[4])
                    self.assertLessEqual(word[2], page.rect.width + 1, word[4])
                    self.assertGreaterEqual(word[1], -1, word[4])
                    self.assertLessEqual(word[3], page.rect.height + 1, word[4])
                pixels = page.get_pixmap(matrix=pymupdf.Matrix(.25, .25), alpha=False)
                self.assertNotEqual(pixels.pixel(0, pixels.height // 2), (255, 255, 255))


if __name__ == "__main__":
    unittest.main()

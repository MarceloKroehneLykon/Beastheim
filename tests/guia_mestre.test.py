import hashlib
from pathlib import Path
import re
import sys
import unicodedata
import unittest
from urllib.parse import unquote

from bs4 import BeautifulSoup
import markdown
import pymupdf
from pypdf import PdfReader
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
FOLDER = ROOT / "guia_mestre"
sys.path.insert(0, str(FOLDER))
from montar_guia import KINGDOMS, npc_sections, render_markdown
from gerar_pdf import indexed_headings, locate_pages, with_pages


def compact(text):
    return re.sub(r"[\W_]+", "", unicodedata.normalize("NFKC", text).casefold())


def text_blocks(soup):
    return [node.get_text(" ", strip=True) for node in soup.select("p, li, td, th, figcaption, .cap, .twoskins, .dname, .ddom")
            if node.get_text(" ", strip=True)]


class GuideTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.source = (FOLDER / "guia_do_mestre.html").read_text(encoding="utf-8")
        cls.soup = BeautifulSoup(cls.source, "html.parser")
        cls.pdf = FOLDER / "Beastheim-Guia-do-Mestre.pdf"
        cls.document = pymupdf.open(cls.pdf)
        cls.pdf_text = compact("".join(
            block[4] for page in cls.document
            for block in page.get_text("blocks")
            if 32 < block[1] and block[3] < page.rect.height - 32
        ))

    @classmethod
    def tearDownClass(cls):
        cls.document.close()

    def assert_blocks_present(self, expected, actual, context):
        for block in expected:
            with self.subTest(context=context, text=block[:90]):
                self.assertIn(compact(block), actual)
                self.assertTrue(compact(block) in self.pdf_text, f"Texto ausente do PDF: {block[:150]}")

    def test_complete_kingdom_lore_and_npc_sheets(self):
        self.assertEqual(len(self.soup.select("[data-kingdom]")), 7)
        self.assertEqual(len(self.soup.select("[data-npc]")), 28)
        self.assertEqual(len(self.soup.select("[data-combat]")), 28)
        for slug, _, _ in KINGDOMS:
            directory = ROOT / "reinos" / slug
            original = BeautifulSoup((directory / "guia_do_reino.html").read_text(encoding="utf-8"), "html.parser")
            for repeated in original.select(".twoskins"):
                repeated.decompose()
            compiled = self.soup.select_one(f'[data-kingdom="{slug}"]')
            self.assert_blocks_present(text_blocks(original), compact(compiled.get_text()), slug)
            _, profiles = npc_sections(directory / "habitantes_do_reino.md")
            for index, (_, biography, combat) in enumerate(profiles, 1):
                for text, selector in ((biography, f'[data-npc="npc-{slug}-{index}"]'),
                                       (combat, f'[data-combat="ficha-{slug}-{index}"]')):
                    expected = BeautifulSoup(render_markdown(text, directory), "html.parser")
                    actual = compact(self.soup.select_one(selector).get_text())
                    self.assert_blocks_present(text_blocks(expected), actual, selector)

    def test_complete_rule_appendices_and_highlands(self):
        for anchor, path in (
            ("mito", ROOT / "Deuses" / "o_mito_de_origem_de_beastheim.md"),
            ("deuses", ROOT / "Deuses" / "deuses.md"),
            ("formas", ROOT / "racas.md"),
            ("maldicoes", ROOT / "Deuses" / "maldicoes.md"),
            ("historia", ROOT / "historia_e_ganchos_de_campanha_beastheim.md"),
            ("terras-altas", FOLDER / "terras_altas.md"),
        ):
            expected = BeautifulSoup(markdown.markdown(path.read_text(encoding="utf-8"), extensions=["tables"]), "html.parser")
            actual = compact(self.soup.find(id=anchor).parent.get_text())
            self.assert_blocks_present(text_blocks(expected), actual, anchor)

    def test_serene_islands_remain_unknown_to_alvura(self):
        unknown = "ninguém sabe por que flutuam ou o que existe nelas"
        kingdom = ROOT / "reinos" / "alvura" / "guia_do_reino.html"
        for path in (kingdom, FOLDER / "guia_do_mestre.html", FOLDER / "terras_altas.md"):
            source = path.read_text(encoding="utf-8")
            self.assertIn(unknown, source, str(path))
            self.assertNotIn("só os nascidos de Alvura sabem", source, str(path))
            self.assertNotIn("foram os primeiros testes do ritual", source, str(path))
            self.assertNotIn("Os sacerdotes conhecem sua própria obra", source, str(path))
        self.assertIn(compact(unknown), self.pdf_text)
        self.assertNotIn(compact("só os nascidos de Alvura sabem"), self.pdf_text)
        self.assertNotIn(compact("foram os primeiros testes do ritual"), self.pdf_text)
        secret = self.soup.find(id="segredo-alvura").find_next_sibling("p").get_text(" ", strip=True)
        self.assertIn("continuam desconhecidos, até para Helena", secret)
        self.assertIn("Tapeçaria da Subida", secret)
        clues = (FOLDER / "ferramentas_do_mestre.html").read_text(encoding="utf-8")
        for text in (clues, self.source):
            self.assertNotIn("as Ilhas Serenas foram testes", text)
            self.assertNotIn("As Ilhas Serenas continuam testes mortais", text)
            self.assertIn("As Ilhas Serenas permanecem inexploradas", text)

    def test_ore_ambush_matches_the_continental_geography(self):
        truth = self.soup.find(id="verdade-da-crise").parent
        scene = self.soup.find(id="sessao-2").find_next_sibling("p")
        clue = self.soup.select_one('[data-event="crise-carroca"]')
        border = "fronteira entre Forja-Funda e Veludo"
        self.assertIn(border, truth.get_text(" ", strip=True))
        self.assertIn("entre Forja-Funda e Veludo", scene.get_text(" ", strip=True))
        self.assertIn(border, clue.get_text(" ", strip=True))
        self.assertIn(compact(border), self.pdf_text)
        self.assertNotIn("fronteira entre Veludo e Uivo-Negro", self.source)
        route = "saiu de Forja-Funda com destino a compradores de Veludo"
        self.assertIn(route, truth.get_text(" ", strip=True))
        self.assertIn(compact(route), self.pdf_text)
        self.assertIn("roubado antes da entrega", truth.get_text(" ", strip=True))
        self.assertNotIn("corredor comercial entre", truth.get_text(" ", strip=True))
        self.assertIn("a carga viajava de Forja-Funda para Veludo", clue.get_text(" ", strip=True))
        purchases = self.soup.select_one('[data-event="crise-baile"]')
        self.assertIn("compras de equipamentos, não a origem do minério", purchases.get_text(" ", strip=True))
        self.assertIn("Dorian Vhal é o responsável", truth.get_text(" ", strip=True))
        self.assertIn("três lotes menores", truth.get_text(" ", strip=True))
        self.assertTrue(any(all(compact(text) in compact(page.get_text()) for text in text_blocks(truth))
                            for page in self.document), "A verdade da crise ficou dividida entre páginas.")

    def test_five_complete_creatures_and_prompts(self):
        cards = self.soup.select("[data-highland-creature]")
        self.assertEqual(len(cards), 5)
        locations = locate_pages(self.pdf, indexed_headings(self.source))
        text = (FOLDER / "criaturas_das_terras_altas.md").read_text(encoding="utf-8")
        sections = re.split(r"^## ", text, flags=re.MULTILINE)[1:]
        for section, card in zip(sections, cards):
            body, prompt = section.split("### Prompt de ilustração", 1)
            expected = BeautifulSoup(markdown.markdown(body, extensions=["tables"]), "html.parser")
            self.assert_blocks_present(text_blocks(expected), compact(card.get_text()), body[:80])
            page = self.document[locations[card.h3["id"]] - 1]
            for block in text_blocks(expected):
                self.assertTrue(compact(block) in compact(page.get_text()),
                                f"Ficha com continuação: {card.h3.get_text()}: {block[:80]}")
            for field in ("Tipo:", "Iniciativa:", "Percepção:", "Atributos:", "Perícias:", "Ataques (Padrão):", "Habilidades", "Equipamento e tesouro:", "Tática:", "Encontro sem combate:"):
                self.assertIn(field, card.get_text())
            tables = card.select("table")
            self.assertEqual(len(tables), 2)
            values = [cell.get_text() for cell in tables[0].select("tbody td")]
            self.assertGreater(int(values[0]), 0)
            mana = int(values[1])
            self.assertGreater(mana, 0)
            self.assertTrue(all(int(cost) <= mana for cost in re.findall(r"(\d+) PM", body)))
            for requirement in ("1536 x 1024", "3:2", "32-pixel", "#FFFFFF", "1472 x 960", "no text", "no watermark"):
                self.assertIn(requirement, prompt)
        self.assertNotIn("**Prompt:**", self.source)
        self.assertEqual(len(self.soup.select(".missing-art")), 5)
        self.assertIn("não são as", self.soup.find(id="terras-altas").parent.get_text())

    def test_links_page_numbers_and_edit_preservation(self):
        headings = indexed_headings(self.source)
        locations = locate_pages(self.pdf, headings)
        self.assertEqual(list(locations.values()), sorted(locations.values()))
        ids = [node["id"] for node in self.soup.select("[id]")]
        self.assertEqual(len(ids), len(set(ids)))
        for link in self.soup.select("a[href]"):
            href = link["href"]
            if href.startswith("#"):
                self.assertIn(href[1:], ids)
            elif not href.startswith(("https:", "http:")):
                self.assertTrue((FOLDER / unquote(href)).resolve().is_file(), href)
        for reference in self.soup.select("[data-page-ref]"):
            self.assertEqual(reference.get_text(), str(locations[reference["data-page-ref"]]))
        changed = self.source.replace("Sete coroas. Três formas.", "Edição manual preservada. Três formas.", 1)
        paginated = with_pages(changed, headings, locations)
        self.assertIn("Edição manual preservada.", paginated)
        with PdfReader(self.pdf) as reader:
            self.assertTrue(reader.outline)
            for page in reader.pages:
                for item in page.get("/Annots", []):
                    annotation = item.get_object()
                    destination = annotation.get("/Dest")
                    if isinstance(destination, str):
                        self.assertIn(destination, reader.named_destinations)

    def test_three_applied_improvements(self):
        improvements = self.soup.select("[data-improvement]")
        self.assertEqual({node["data-improvement"] for node in improvements}, {"consulta", "pistas", "relogios"})
        original = BeautifulSoup((FOLDER / "ferramentas_do_mestre.html").read_text(encoding="utf-8"), "html.parser")
        for section in original.select("[data-improvement]"):
            expected = [block for block in text_blocks(section) if "p. —" not in block]
            actual = compact(self.soup.select_one(f'[data-improvement="{section["data-improvement"]}"]').get_text())
            self.assert_blocks_present(expected, actual, section["data-improvement"])

    def test_opening_chapters_present_context_before_reference_tools(self):
        chapters = self.soup.select("body > section.chapter > h2[data-index='capitulo']")
        expected = ["como-usar", "atlas", "verdade-da-crise", "elenco-da-crise",
                    "sessoes", "conducao", "desfechos", "painel-do-mestre",
                    "mapa-de-pistas", "relogios-de-faccao", "reino-solaria"]
        self.assertEqual([heading["id"] for heading in chapters[:len(expected)]], expected)
        locations = locate_pages(self.pdf, indexed_headings(self.source))
        pages = [locations[anchor] for anchor in expected]
        self.assertTrue(all(left < right for left, right in zip(pages, pages[1:])))
        introduction = self.soup.find(id="como-usar").parent
        self.assertTrue(introduction.find("h3", string="Sessão zero"))
        self.assertEqual(len(self.soup.select("#ordem-de-leitura")), 1)
        original = BeautifulSoup((FOLDER / "conteudo_editorial.html").read_text(encoding="utf-8"), "html.parser")
        for section in original.select("section.chapter"):
            anchor = section.h2["id"]
            actual = compact(self.soup.find(id=anchor).parent.get_text())
            self.assert_blocks_present(text_blocks(section), actual, anchor)

    def test_detailed_events_have_cause_evidence_limits_and_continuation(self):
        section = self.soup.select_one('[data-improvement="pistas"]')
        expected_groups = {"crise": 6, "solaria": 3, "alvura": 3, "escoria": 3,
                           "uivo": 3, "forja": 3, "veludo": 3, "nocturna": 3, "altas": 3}
        events = section.select("[data-event]")
        page_texts = [compact(page.get_text()) for page in self.document]
        self.assertEqual(len(events), sum(expected_groups.values()))
        self.assertEqual(len({event["data-event"] for event in events}), len(events))
        for group, count in expected_groups.items():
            self.assertEqual(len(section.select(f'[data-event^="{group}-"]')), count)
        for event in events:
            with self.subTest(event=event["data-event"]):
                self.assertTrue(event.h4.get_text(strip=True))
                paragraphs = event.find_all("p", recursive=False)
                self.assertEqual(len(paragraphs), 5)
                for paragraph, label in zip(paragraphs, ("Verdade:", "Entrada:", "Apuração:",
                                                       "Revelação e limite:", "Saídas e consequência:")):
                    self.assertEqual(paragraph.b.get_text(), label)
                    self.assertGreater(len(paragraph.get_text().split()), 12)
                self.assertTrue(any(all(compact(paragraph.get_text()) in page for paragraph in paragraphs)
                                    for page in page_texts), "Acontecimento dividido entre páginas.")
        for anchor in ("pistas-crise", "pistas-solaria", "pistas-alvura", "pistas-escoria",
                       "pistas-uivo-negro", "pistas-forja-funda", "pistas-veludo",
                       "pistas-nocturna", "pistas-terras-altas", "conectar-segredos"):
            self.assertEqual(section.find(id=anchor)["data-index"], "rota")

    def test_all_existing_artwork_embedded_and_no_fake_portraits(self):
        hashes = set()
        images = self.soup.select("img[src]")
        for image in images:
            path = (FOLDER / unquote(image["src"])).resolve()
            self.assertTrue(path.is_file(), path)
            hashes.add(hashlib.sha256(path.read_bytes()).hexdigest())
        self.assertEqual(len(hashes), 52)
        embedded = set()
        for page in self.document:
            for image in page.get_images():
                embedded.add(hashlib.sha256(self.document.extract_image(image[0])["image"]).hexdigest())
        self.assertTrue(hashes <= embedded, f"{len(hashes - embedded)} supplied images missing from PDF")
        for slug, _, portraits in KINGDOMS:
            for index, portrait in enumerate(portraits, 1):
                self.assertEqual(len(self.soup.select_one(f'[data-npc="npc-{slug}-{index}"]').select("img")), 1)
                path = ROOT / "reinos" / slug / "habitantes_ilustrados" / (portrait + ".png")
                with Image.open(path) as image:
                    self.assertEqual(image.size, (1536, 1024))
                    rgb = image.convert("RGB")
                    for box in ((0, 0, 1536, 32), (0, 992, 1536, 1024), (0, 0, 32, 1024), (1504, 0, 1536, 1024)):
                        self.assertEqual(rgb.crop(box).getextrema(), ((255, 255),) * 3)

    def test_single_two_skins_explanation(self):
        self.assertEqual(len(self.soup.select("#duas-peles")), 1)
        self.assertFalse(self.soup.select(".twoskins"))
        self.assertEqual(self.pdf_text.count(compact("As três formas e a investigação")), 1)

    def test_page_bounds_full_bleed_and_no_empty_pages(self):
        for index, page in enumerate(self.document):
            with self.subTest(page=index + 1):
                blocks = [block for block in page.get_text("blocks") if 32 < block[1] < page.rect.height - 32]
                self.assertTrue(blocks, "Empty body page")
                if index > 0:
                    self.assertIn(f"\u2014 {index + 1} \u2014", page.get_text())
                for block in blocks:
                    self.assertGreaterEqual(block[0], 37)
                    self.assertLessEqual(block[2], page.rect.width - 37)
                    self.assertLessEqual(block[3], page.rect.height - 33)
                pixmap = page.get_pixmap(matrix=pymupdf.Matrix(.5, .5), alpha=False)
                for fraction in (.05, .5, .95):
                    alpha = .06 * (1 - fraction / .22) if fraction < .22 else .08 * ((fraction - .78) / .22) if fraction > .78 else 0
                    expected = tuple(round(base * (1 - alpha) + tint * alpha) for base, tint in zip((241, 231, 207), (74, 13, 13)))
                    pixel = pixmap.pixel(2, round(pixmap.height * fraction))
                    self.assertTrue(all(abs(a - b) <= 3 for a, b in zip(pixel, expected)), (pixel, expected))


if __name__ == "__main__":
    unittest.main()

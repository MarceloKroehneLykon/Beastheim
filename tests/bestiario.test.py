import re
import sys
from hashlib import sha256
from html import unescape
from html.parser import HTMLParser
from pathlib import Path
from unicodedata import normalize

import pymupdf
from PIL import Image
from pypdf import PdfReader


class BestiaryParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.stack = []
        self.images = []

    def handle_starttag(self, tag, attrs):
        if tag == "img":
            attributes = dict(attrs)
            assert attributes.get("src") and attributes.get("alt"), attributes
            self.images.append(attributes["src"])
        if tag not in {"meta", "img", "br", "hr", "link", "input"}:
            self.stack.append(tag)

    def handle_endtag(self, tag):
        assert self.stack and self.stack[-1] == tag, (tag, self.getpos())
        self.stack.pop()


def plain_text(value):
    return " ".join(normalize("NFKC", unescape(re.sub(r"<[^>]+>", " ", value))).split())


root = Path(__file__).resolve().parent.parent
folder = root / "bestiario"
sys.path.insert(0, str(root))
from bestiario.gerar_pdf import format_combat

legacy_body = (
    '<div class="stat-body"><p><b>Descrição:</b> Vigia da fronteira.</p>'
    '<div class="linha-combate">Iniciativa +9 | Percepção +8 (faro, visão no escuro) | '
    'Defesa 22 | Fort +7, Ref +9, Von +5 | PV 85 | PM 17 | Desl. 9m, voo 12m (planar)</div>'
    '<p><b>Ataques:</b> Lança +12 (1d8+5).</p></div>'
)
formatted = format_combat(legacy_body, "Arpoador de Convés")
assert re.findall(r'<strong class="metric-value">([^<]+)</strong>', formatted) == [
    "85", "17", "22", "9m, voo 12m (planar)", "+7", "+9", "+5"
], "Valores de combate alterados na migração"
assert "Percepção:</b> +8 (faro, visão no escuro)" in formatted, "Sentidos especiais perdidos"
assert formatted.index('class="combat-vitals"') < formatted.index("<b>Descrição:</b>")
assert "<p><b>Ataques:</b> Lança +12 (1d8+5).</p>" in formatted, "Ataque perdido na migração"
missing_mana = legacy_body.replace(" | PM 17", "")
assigned = re.findall(
    r'<strong class="metric-value">([^<]+)</strong>',
    format_combat(missing_mana, "Arpoador de Convés"),
)
assert int(assigned[1]) > 0 and assigned[:1] + assigned[2:] == ["85", "22", "9m, voo 12m (planar)", "+7", "+9", "+5"]
try:
    format_combat(missing_mana, "Criatura sem reserva definida")
except ValueError as error:
    assert "reserva de mana" in str(error)
else:
    raise AssertionError("Mana ausente recebeu um valor silencioso")

source = (folder / "bestiario_de_beastheim.html").read_text(encoding="utf-8")
catalog = (folder / "inimigos_de_beastheim.md").read_text(encoding="utf-8")
parser = BestiaryParser()
parser.feed(source)
assert not parser.stack, parser.stack

artwork = {path.stem for path in folder.iterdir() if path.suffix.lower() in {".png", ".jpg", ".jpeg"}}
image_paths = {folder / src for src in parser.images}
paintings = {path.stem: path for path in (folder / "ilustracoes").glob("*.png")}
assert set(paintings) == {path.stem for path in image_paths}, "Nova pintura ausente ou sem referência"
assert len({sha256(path.read_bytes()).hexdigest() for path in paintings.values()}) == len(paintings), (
    "Pintura repetida em criaturas diferentes"
)
for path in paintings.values():
    with Image.open(path) as image:
        assert image.size == (1536, 1024), ("Dimensão fora do padrão dos guias", path)
        for border in [(0, 0, 1536, 32), (0, 992, 1536, 1024),
                       (0, 0, 32, 1024), (1504, 0, 1536, 1024)]:
            assert image.crop(border).getextrema() == ((255, 255),) * 3, (
                "Borda branca fora do padrão", path, border
            )
for path in image_paths:
    assert path.is_file(), ("Imagem ausente", path)
assert artwork == {path.stem for path in image_paths}, "Arte fornecida sem referência no livro"

blocks = re.findall(r'<div class="stat"(?: id="[^"]+")?>.*?</div>\s*</div>', source, re.S)
names = []
for block in blocks:
    name = re.search(r'<span class="nome">([^<]+)', block).group(1).strip()
    names.append(name)
    assert re.search(r'<span class="nd">ND \d+</span>', block), name
    for field in ["Iniciativa", "Percepção", "Defesa", "PV", "Atributos:", "Ataques:", "Tesouro:"]:
        assert field in block, (name, field)
assert len(names) == len(set(names)), "Fichas duplicadas"

aliases = {
    "Capitão Maré-Negra / Corsário das Brumas": "Capitão Maré-Negra",
    "Canhoneiro / Arpoador de Convés": "Arpoador de Convés",
    "Mercenário de Companhia Livre / Caçador de Recompensa": "Mercenário de Companhia Livre",
    "Jacaré-de-Fosso / Crocodilo das Águas Mortas": "Jacaré-de-Fosso das Águas Mortas",
    "Basilisco / Lagarto Couraçado": "Basilisco das Ruínas Antigas",
    "Múmia do Sol Ardente / Guardião das Dunas": "Múmia do Sol Ardente",
    "Barão do Mercado Negro / Chefão dos Túneis": "Barão do Mercado Negro",
    "Autômato / Golem de Fundição Desgovernado": "Autômato de Fundição Desgovernado",
    "Encantador de Salões / Bardo Corruptor": "Encantador de Salões",
    "Acólito do Véu / Conjurador das Sombras": "Acólito do Véu",
    "Morcego-Gigante / Criatura das Cavernas Sombrias": "Morcego-Gigante",
    "Rato-Gigante / Criatura de Esgoto e Porão": "Rato-Gigante",
}

entries = re.findall(r"^\* \*\*(.+?):\*\*", catalog, re.M)
covered = set()
for entry in entries:
    label = re.sub(r" \(ND \d+\)", "", entry)
    expected = aliases.get(label, label)
    matches = [i for i, name in enumerate(names) if name == expected or name.startswith(expected + " — ")]
    assert len(matches) == 1, (label, "Ficha ausente ou ambígua", matches)
    covered.add(matches[0])
    if "(ND " not in entry:
        description = re.search(r"<b>Descrição:</b>(.*?)</p>", blocks[matches[0]], re.S)
        assert description and plain_text(description.group(1)), label

# A ossada é listada dentro da descrição do necromante, não como um item separado.
covered.add(names.index("Esqueleto de Crocodilo-de-Fosso"))
assert len(covered) == len(blocks), "Ficha sem correspondência na lista de inimigos"
for line in re.findall(r"^> \*\*Fichas:\*\* (.+)$", catalog, re.M):
    for name, nd in re.findall(r"([^•]+?) \(ND (\d+)\)", line):
        matches = [i for i, title in enumerate(names) if title.startswith(name.strip() + " — ")]
        assert len(matches) == 1, name
        assert f'<span class="nd">ND {nd}</span>' in blocks[matches[0]], name

reader = PdfReader(folder / "Bestiário de Beastheim.pdf")
pages = [
    " ".join(normalize("NFKC", re.sub(r"(?<=\w)-\s*\n\s*(?=\w)", "-", page.extract_text())).split())
    for page in reader.pages
]
for name in names:
    assert any(name in page for page in pages), ("Ficha ausente no PDF", name)
for block in blocks:
    description = re.search(r"<b>Descrição:</b>(.*?)</p>", block, re.S)
    if description:
        assert any(plain_text(description.group(1)) in page for page in pages), (
            "Descrição incompleta no PDF", plain_text(description.group(1))
        )
assert all(page for page in pages), "Página vazia no PDF"
for number, page in enumerate(pages[1:], start=2):
    assert f"— {number} —" in page, ("Numeração de página ausente ou incorreta", number)
badge = re.search(r'<div class="badge">(.*?)</div>', source, re.S)
assert "".join(plain_text(badge.group(1)).split()) in "".join(pages[0].split()), "Rodapé da capa cortado"
illustrated_blocks = re.findall(
    r'<div class="stat"(?: id="[^"]+")?>\s*<div class="stat-head">\s*<span class="nome">([^<]+)'
    r'(?:(?!</div>).)*</div>\s*<figure class="plate">((?:(?!<figure).)*?)</figure>\s*'
    r'<div class="stat-body">',
    source, re.S,
)
assert len(illustrated_blocks) == len(blocks), "Ficha sem ilustração"
for name, figure in illustrated_blocks:
    caption = re.search(r"<figcaption>(.*?)</figcaption>", figure, re.S)
    assert any(plain_text(caption.group(1)) in page and plain_text(name) in page for page in pages), (
        "Ilustração separada da ficha", name
    )
embedded_images = set()
for page in reader.pages:
    for image in page.images:
        embedded_images.add(sha256(image.indirect_reference.get_object().get_data()).hexdigest())
for path in image_paths:
    assert sha256(path.read_bytes()).hexdigest() in embedded_images, ("Arte não incorporada ao PDF", path)
index = source.split("<!-- CREATURE_INDEX_START -->")[1].split("<!-- CREATURE_INDEX_END -->")[0]
index_entries = re.findall(
    r'<a href="#([^"]+)">([^<]+)</a></td><td class="index-nd">(\d+)</td>'
    r'<td class="index-page">(\d+)</td>', index,
)
assert len(index_entries) == len(blocks), "Sumário incompleto"
assert {plain_text(entry[1]) for entry in index_entries} == set(names), "Criaturas divergentes no sumário"
assert [plain_text(entry[1]) for entry in index_entries] == names, "Fichas fora da ordem do sumário"
index_pages = [int(entry[3]) for entry in index_entries]
assert all(first < second for first, second in zip(index_pages, index_pages[1:])), (
    "Páginas do sumário fora de ordem", index_pages
)
for anchor, name, nd, page_number in index_entries:
    block = next(block for block in blocks if f'id="{anchor}"' in block)
    assert f'<span class="nd">ND {nd}</span>' in block, name
    page = pages[int(page_number) - 1]
    assert "Atributos:" in page and "".join(plain_text(name).split()) in "".join(page.split()), (
        "Página incorreta no sumário", name, page_number
    )
    for paragraph in re.findall(r"<p(?: [^>]+)?>(.*?)</p>", block, re.S):
        assert "".join(plain_text(paragraph).split()) in "".join(page.split()), (
            "Conteúdo da ficha cortado", name, plain_text(paragraph)
        )
    for table_class, labels in [
        ("combat-vitals", ["Vida (PV)", "Mana (PM)", "Defesa", "Deslocamento"]),
        ("combat-saves", ["Fort.", "Ref.", "Von."]),
    ]:
        table = re.search(rf'<table class="{table_class}">(.*?)</table>', block, re.S)
        assert table is not None, ("Dados de combate sem destaque", name, table_class)
        metrics = re.findall(
            r'<span class="metric-label">([^<]+)</span><strong class="metric-value">([^<]+)</strong>',
            table[1],
        )
        assert [label for label, _ in metrics] == labels, ("Campos de combate incompletos", name)
        for label, value in metrics:
            assert "".join(plain_text(label + value).split()) in "".join(page.split()), (
                "Dado de combate cortado no PDF", name, label, value
            )
    destination = reader.named_destinations.get("/" + anchor)
    assert destination is not None, ("Destino do link ausente", name)
    assert reader.get_destination_page_number(destination) + 1 == int(page_number), (
        "Link do sumário aponta para página incorreta", name
    )
linked_destinations = {
    str(annotation.get_object()["/Dest"])
    for page in reader.pages
    for annotation in page.get("/Annots", [])
    if "/Dest" in annotation.get_object()
}
assert {"/" + entry[0] for entry in index_entries} <= linked_destinations, "Link não clicável no sumário"
with pymupdf.open(folder / "Bestiário de Beastheim.pdf") as document:
    reference = None
    reference_profile = None
    for number, page in enumerate(document, start=1):
        pixmap = page.get_pixmap(matrix=pymupdf.Matrix(.25, .25))
        corners = [pixmap.pixel(x, y) for x, y in [
            (1, 1), (pixmap.width - 2, 1),
            (1, pixmap.height - 2), (pixmap.width - 2, pixmap.height - 2),
        ]]
        if reference is None:
            reference = corners
            assert all(pixel[2] < 220 for pixel in corners), "Fundo da capa ausente"
        profile = [pixmap.pixel(1, y) for y in range(1, pixmap.height - 1)]
        if reference_profile is None:
            reference_profile = profile
        assert len(profile) == len(reference_profile) and all(
            abs(channel - expected) <= 3
            for pixel, sample in zip(profile, reference_profile)
            for channel, expected in zip(pixel, sample)
        ), ("Fundo diferente da capa ou com faixas", number)
        assert all(abs(channel - expected) <= 3 for pixel, sample in zip(corners, reference)
                   for channel, expected in zip(pixel, sample)), ("Margem sem fundo da capa", number, corners)
        for content in page.get_text("dict")["blocks"]:
            x0, y0, x1, y1 = content["bbox"]
            assert x0 >= -1 and y0 >= -1 and x1 <= page.rect.width + 1 and y1 <= page.rect.height + 1, (
                "Conteúdo fora da página", number, content["bbox"]
            )
    for anchor, name, nd, page_number in index_entries:
        block = next(block for block in blocks if f'id="{anchor}"' in block)
        path = folder / re.search(r'<img src="([^"]+)"', block)[1]
        image_hash = sha256(path.read_bytes()).hexdigest()
        number = int(page_number) - 1
        images = [
            image for image in reader.pages[number].images
            if sha256(image.indirect_reference.get_object().get_data()).hexdigest() == image_hash
        ]
        assert len(images) == 1, ("Ilustração ausente na página da ficha", name)
        page = document[number]
        image = page.get_image_rects(images[0].indirect_reference.idnum)[0]
        assert any(rect.y1 <= image.y0 for rect in page.search_for("ND " + nd)), (
            "Cabeçalho abaixo da imagem", name
        )
        vitals = page.search_for("Vida (PV)")
        saves = page.search_for("Fort.")
        assert vitals and saves and image.y1 <= vitals[0].y0 < saves[0].y0, (
            "Imagem, dados principais e resistências fora de ordem", name
        )
print(
    f"Bestiário validado: {len(entries)} entradas, {len(blocks)} fichas, "
    f"{len(image_paths)} artes e {len(pages)} páginas."
)

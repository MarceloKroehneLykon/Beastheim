import os
import re
import subprocess
import tempfile
from dataclasses import dataclass
from html import escape, unescape
from pathlib import Path
from unicodedata import normalize

from PIL import Image, ImageOps
from pypdf import PdfReader, PdfWriter
from pypdf.generic import (
    ArrayObject, BooleanObject, DecodedStreamObject, DictionaryObject,
    FloatObject, NameObject, NumberObject,
)


FOLDER = Path(__file__).resolve().parent
SOURCE = FOLDER / "bestiario_de_beastheim.html"
OUTPUT = FOLDER / "Bestiário de Beastheim.pdf"
INDEX_START = "<!-- CREATURE_INDEX_START -->"
INDEX_END = "<!-- CREATURE_INDEX_END -->"
STAT_HEAD = re.compile(
    r'<div class="stat"(?: id="[^"]+")?>\s*<div class="stat-head">\s*'
    r'<span class="nome">(?P<name>[^<]+)<span class="tipo">(?P<kind>[^<]+)</span></span>\s*'
    r'<span class="nd">ND (?P<nd>\d+)</span>'
)
COMBAT_LINE = re.compile(
    r"Iniciativa (?P<initiative>[^|]+) \| Percepção (?P<perception>[^|]+) \| "
    r"Defesa (?P<defense>\d+) \| Fort (?P<fort>[+-]\d+), Ref (?P<ref>[+-]\d+), "
    r"Von (?P<von>[+-]\d+) \| PV (?P<hp>\d+)(?: \| PM (?P<mp>\d+))? \| Desl\. (?P<speed>.+)"
)
ADDED_MANA = {
    "Despertado pelo Sangue": 6,
    "Esqueleto de Crocodilo-de-Fosso": 4,
    "Arpoador de Convés": 6,
    "Basilisco das Ruínas Antigas": 12,
    "Construto ou Autômato Antigo": 10,
    "Corvo-Carniceiro / Rapina das Carcaças": 4,
    "Enxame de Escorpiões ou Aranhas": 4,
    "Espírito da Terra / Elemental Local": 28,
    "Jacaré-de-Fosso das Águas Mortas": 6,
    "Sapo-Gigante do Brejo": 4,
    "Serpente-Estranguladora das Ruínas": 6,
    "Escorpião-das-Dunas / Víbora do Deserto": 6,
    "Múmia do Sol Ardente — Solária": 20,
    "Morcego-Gigante — Nocturna": 6,
    "Rato-Gigante — Escória": 6,
    "Felino Selvagem / Caçador das Sombras — Veludo": 6,
    "Lobo-Cinzento Selvagem / Matilha Feroz — Alvura": 6,
    "Lobo-Espiritual da Névoa — Alvura": 12,
    "Bárbaro Renegado do Inverno — Uivo-Negro": 12,
    "Urso-Pardo das Montanhas / Predador Ártico": 10,
    "Autômato de Fundição Desgovernado — Forja-Funda": 10,
    "Verme-da-Rocha Ancião — Forja-Funda": 18,
}


@dataclass(frozen=True)
class Creature:
    name: str
    nd: int
    group: str
    anchor: str
    kind: str


def text(value):
    return " ".join(normalize("NFKC", unescape(re.sub(r"<[^>]+>", "", value))).split())


def compact(value):
    return "".join(text(value).split())


def alphabetical_key(name):
    return normalize("NFKD", name).casefold()


def combat_table(class_name, entries, caption=None):
    cells = "".join(
        f'<td class="{key}"><span class="metric-label">{escape(label)}</span>'
        f'<strong class="metric-value">{escape(str(value))}</strong></td>'
        for key, label, value in entries
    )
    title = f"<caption>{escape(caption)}</caption>" if caption else ""
    return f'<table class="{class_name}">{title}<tbody><tr>{cells}</tr></tbody></table>'


def format_combat(body, name):
    line = re.search(r'<div class="linha-combate">(.*?)</div>', body, re.S)
    if line is None:
        if 'class="combat-vitals"' not in body:
            raise ValueError(f"Dados de combate ausentes em {name}.")
        return body
    values = COMBAT_LINE.fullmatch(text(line[1]))
    if values is None:
        raise ValueError(f"Dados de combate inválidos em {name}: {text(line[1])}")
    mana = values["mp"]
    if mana is None:
        if name not in ADDED_MANA:
            raise ValueError(f"Defina a reserva de mana de {name} antes de exportar.")
        mana = ADDED_MANA[name]
    vitals = combat_table("combat-vitals", [
        ("vital-pv", "Vida (PV)", values["hp"]),
        ("vital-pm", "Mana (PM)", mana),
        ("vital-defense", "Defesa", values["defense"]),
        ("vital-speed", "Deslocamento", values["speed"]),
    ])
    saves = combat_table("combat-saves", [
        ("save-fort", "Fort.", values["fort"]),
        ("save-ref", "Ref.", values["ref"]),
        ("save-von", "Von.", values["von"]),
    ], "Resistências")
    senses = (
        f'<p class="combat-senses"><b>Iniciativa:</b> {escape(values["initiative"])}'
        f' | <b>Percepção:</b> {escape(values["perception"])}</p>'
    )
    body = body[:line.start()] + body[line.end():]
    return body.replace('<div class="stat-body">', f'<div class="stat-body">\n{vitals}\n{saves}\n{senses}', 1)


def prepare_source(source):
    source = re.sub(r'<article class="creature">\s*(.*?)\s*</article>', r"\1", source, flags=re.S)
    creatures = []
    for match in STAT_HEAD.finditer(source):
        groups = list(re.finditer(r'<h3 class="grupo">(.*?)</h3>', source[:match.start()], re.S))
        if not groups:
            raise ValueError("Ficha sem grupo no bestiário.")
        name = text(match["name"])
        slug = normalize("NFKD", name).encode("ascii", "ignore").decode().lower()
        anchor = "criatura-" + re.sub(r"[^a-z0-9]+", "-", slug).strip("-")
        creatures.append(Creature(name, int(match["nd"]), text(groups[-1][1]), anchor, text(match["kind"])))
    if not creatures or len({entry.anchor for entry in creatures}) != len(creatures):
        raise ValueError("Bestiário vazio ou identificadores de criaturas duplicados.")
    anchors = iter(creatures)
    source = STAT_HEAD.sub(
        lambda match: re.sub(r'<div class="stat"(?: id="[^"]+")?>',
                             f'<div class="stat" id="{next(anchors).anchor}">', match[0], count=1),
        source,
    )
    source = re.sub(
        r'(?P<figure><figure class="plate">(?:(?!<figure).)*?</figure>)\s*'
        r'(?P<opening><div class="stat" id="[^"]+">)\s*'
        r'(?P<head><div class="stat-head">(?:(?!</div>).)*</div>)',
        lambda match: f'{match["opening"]}\n{match["head"]}\n{match["figure"]}',
        source, flags=re.S,
    )

    def format_card(match):
        block = match[0]
        name = text(STAT_HEAD.search(block)["name"])
        body = re.search(r'<div class="stat-body">.*?</div>\s*</div>', block, re.S)
        if body is None:
            raise ValueError(f"Descrições ausentes em {name}.")
        return block[:body.start()] + format_combat(body[0], name)

    source = re.sub(r'<div class="stat" id="[^"]+">.*?</div>\s*</div>', format_card, source, flags=re.S)
    source, count = re.subn(
        r'(<div class="stat" id="[^"]+">\s*'
        r'<div class="stat-head">(?:(?!</div>).)*</div>\s*'
        r'<figure class="plate">(?:(?!<figure).)*?</figure>\s*'
        r'<div class="stat-body">.*?</div>\s*</div>)',
        r'<article class="creature">\n\1\n</article>', source, flags=re.S,
    )
    if count != len(creatures):
        raise ValueError("Cada ficha deve conter cabeçalho, ilustração e descrições, nesta ordem.")
    groups = list(re.finditer(r'<h3 class="grupo">.*?</h3>', source, re.S))
    for index in range(len(groups) - 1, -1, -1):
        start = groups[index].end()
        end = groups[index + 1].start() if index + 1 < len(groups) else len(source)
        body = source[start:end]
        articles = list(re.finditer(r'<article class="creature">.*?</article>', body, re.S))
        if not articles:
            raise ValueError("Grupo sem fichas no bestiário.")
        introductions = "".join(
            body[first.end():second.start()]
            for first, second in zip(articles, articles[1:])
        ).strip()
        ordered = sorted(
            articles, key=lambda article: alphabetical_key(text(STAT_HEAD.search(article[0])["name"]))
        )
        replacement = (introductions + "\n\n" if introductions else "") + "\n\n".join(
            article[0] for article in ordered
        )
        source = source[:start + articles[0].start()] + replacement + source[start + articles[-1].end():]
    return re.sub(r"(?m)^[ \t]+$", "", source), creatures


def make_index(creatures, pages):
    groups = {}
    for creature in creatures:
        groups.setdefault(creature.group, []).append(creature)
    lines = [
        '<section class="creature-index page-pad" id="sumario-criaturas">',
        '<div class="part-banner"><div class="kicker">Guia de consulta</div>',
        '<h2>Sumário das Criaturas</h2></div>',
        '<p class="index-intro">Todas as criaturas, organizadas por categoria e reino. '
        'Os números indicam a página do PDF; clique no nome para abrir a ficha.</p>',
        '<div class="index-columns">',
    ]
    for group, entries in groups.items():
        lines.extend([
            '<div class="index-group">',
            f"<h3>{escape(group)}</h3>",
            '<table class="index-table"><thead><tr><th>Criatura</th>'
            '<th class="index-nd">ND</th><th class="index-page">Pág.</th></tr></thead><tbody>',
        ])
        for creature in sorted(entries, key=lambda entry: alphabetical_key(entry.name)):
            lines.append(
                f'<tr><td><a href="#{creature.anchor}">{escape(creature.name)}</a></td>'
                f'<td class="index-nd">{creature.nd}</td>'
                f'<td class="index-page">{pages.get(creature.anchor, "—")}</td></tr>'
            )
        lines.append("</tbody></table></div>")
    lines.append("</div></section>")
    return "\n".join(lines)


def with_index(source, index):
    if source.count(INDEX_START) != 1 or source.count(INDEX_END) != 1:
        raise ValueError("Marcadores do sumário ausentes ou duplicados.")
    before, remainder = source.split(INDEX_START)
    _, after = remainder.split(INDEX_END)
    return before + INDEX_START + "\n" + index + "\n" + INDEX_END + after


def locate_creatures(pdf, creatures):
    reader = PdfReader(pdf)
    pages = [compact(page.extract_text()) for page in reader.pages]
    destinations = reader.named_destinations
    locations = {}
    for creature in creatures:
        destination = destinations.get("/" + creature.anchor)
        if destination is None:
            raise ValueError(f"Link interno ausente para {creature.name}.")
        page_number = reader.get_destination_page_number(destination)
        heading = compact(f"{creature.name} {creature.kind} ND {creature.nd}")
        if not 0 <= page_number < len(pages) or heading not in pages[page_number]:
            raise ValueError(f"O link de {creature.name} não aponta para sua ficha.")
        locations[creature.anchor] = page_number + 1
    return locations


def find_browser():
    for variable in ("PROGRAMFILES(X86)", "PROGRAMFILES", "LOCALAPPDATA"):
        directory = os.environ.get(variable)
        if directory:
            path = Path(directory) / "Microsoft" / "Edge" / "Application" / "msedge.exe"
            if path.is_file():
                return path
    raise FileNotFoundError("Microsoft Edge não encontrado. Instale-o para exportar o bestiário.")


def apply_page_background(pdf):
    colored = pdf.with_name("bestiario-com-fundo.pdf")
    base = (241, 231, 207)
    tint = (74, 13, 13)

    def numbers(values):
        return ArrayObject([FloatObject(value) for value in values])

    def blend(alpha):
        return [(color * (1 - alpha) + shade * alpha) / 255 for color, shade in zip(base, tint)]

    stops = [blend(.06), blend(0), blend(0), blend(.08)]
    function = DictionaryObject({
        NameObject("/FunctionType"): NumberObject(3),
        NameObject("/Domain"): numbers([0, 1]),
        NameObject("/Bounds"): numbers([.22, .78]),
        NameObject("/Encode"): numbers([0, 1, 0, 1, 0, 1]),
        NameObject("/Functions"): ArrayObject([
            DictionaryObject({
                NameObject("/FunctionType"): NumberObject(2),
                NameObject("/Domain"): numbers([0, 1]),
                NameObject("/C0"): numbers(start),
                NameObject("/C1"): numbers(end),
                NameObject("/N"): NumberObject(1),
            })
            for start, end in zip(stops, stops[1:])
        ]),
    })
    with PdfReader(pdf) as reader, PdfWriter(clone_from=reader) as writer:
        for page in writer.pages:
            width, height = float(page.mediabox.width), float(page.mediabox.height)
            resources = DictionaryObject(page["/Resources"].get_object())
            shadings = DictionaryObject(resources.get("/Shading", DictionaryObject()).get_object())
            shadings[NameObject("/BeastheimPageBackground")] = DictionaryObject({
                NameObject("/ShadingType"): NumberObject(2),
                NameObject("/ColorSpace"): NameObject("/DeviceRGB"),
                NameObject("/Coords"): numbers([0, height, 0, 0]),
                NameObject("/Function"): function,
                NameObject("/Extend"): ArrayObject([BooleanObject(True), BooleanObject(True)]),
            })
            resources[NameObject("/Shading")] = shadings
            page[NameObject("/Resources")] = resources
            contents = page.get_contents()
            if contents is None:
                raise ValueError("Página sem conteúdo na exportação do bestiário.")
            background = DecodedStreamObject()
            background.set_data(
                f"q 0 0 {width:.3f} {height:.3f} re W n /BeastheimPageBackground sh Q\n".encode("ascii")
                + contents.get_data()
            )
            page.replace_contents(background)
            page.compress_content_streams()
        writer.write(colored)
    colored.replace(pdf)


def prepare_artwork(source):
    paths = sorted(set(re.findall(r'<img\s[^>]*src="([^"]+)"', source)))
    originals = [FOLDER / "ilustracoes" / (Path(path).stem + ".png") for path in paths]
    for path in originals:
        if not path.is_file():
            raise FileNotFoundError(f"Ilustração ausente: {path}")
    (FOLDER / "_print").mkdir(exist_ok=True)
    for original, relative in zip(originals, paths):
        with Image.open(original) as artwork:
            image = ImageOps.exif_transpose(artwork).convert("RGB")
            image.thumbnail((1400, 1400), Image.Resampling.LANCZOS)
            image.save(FOLDER / relative, quality=90, optimize=True)


def main():
    source, creatures = prepare_source(SOURCE.read_text(encoding="utf-8"))
    prepare_artwork(source)
    browser = find_browser()
    locations = {}
    with tempfile.TemporaryDirectory(prefix="beastheim-bestiario-") as directory:
        temporary = Path(directory)
        html = temporary / "bestiario.html"
        pdf = temporary / "bestiario.pdf"
        for attempt in range(4):
            rendered = with_index(source, make_index(creatures, locations))
            base = escape(FOLDER.as_uri() + "/", quote=True)
            html.write_text(rendered.replace("<head>", f'<head>\n<base href="{base}">', 1), encoding="utf-8")
            with tempfile.TemporaryFile() as browser_log:
                try:
                    subprocess.run(
                        [str(browser), "--headless", "--disable-gpu", "--no-first-run",
                         "--no-pdf-header-footer", f"--user-data-dir={temporary / 'edge-profile'}",
                         f"--print-to-pdf={pdf}", html.as_uri()],
                        check=True, timeout=120, stdout=browser_log, stderr=browser_log,
                    )
                except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as error:
                    browser_log.seek(0)
                    diagnostic = browser_log.read().decode("utf-8", errors="replace")
                    raise RuntimeError(f"Falha ao exportar com o navegador: {error}\n{diagnostic}") from error
            if not pdf.is_file():
                raise FileNotFoundError("O navegador não produziu o PDF.")
            apply_page_background(pdf)
            actual = locate_creatures(pdf, creatures)
            print(f"Exportação {attempt + 1}: {len(creatures)} páginas de fichas localizadas.")
            if actual == locations:
                OUTPUT.write_bytes(pdf.read_bytes())
                SOURCE.write_text(rendered, encoding="utf-8")
                print(f"PDF e sumário atualizados: {OUTPUT}")
                break
            locations = actual
        else:
            raise RuntimeError("A paginação do sumário não estabilizou; arquivos finais não foram alterados.")


if __name__ == "__main__":
    main()

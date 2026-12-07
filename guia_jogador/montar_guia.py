"""Assemble the player guide from public lore and current authored rules."""

import argparse
from html import escape
from pathlib import Path
import re
import sys

from bs4 import BeautifulSoup
import markdown
from PIL import Image, ImageOps

FOLDER = Path(__file__).resolve().parent
ROOT = FOLDER.parent
sys.path.insert(0, str(ROOT))
from guia_mestre.montar_guia import STYLE

SOURCE = FOLDER / "guia_do_jogador.html"
KINGDOMS = (
    ("solaria", "Solária", "Leão", "Aureon", "Rei Aurélio Valen", "Alvura", "Nocturna"),
    ("alvura", "Alvura", "Ovelha", "Lânis", "Suma-Pastora Helena", "Solária", "Uivo-Negro"),
    ("escoria", "Escória", "Rato", "Vexis", "Rato-Rei Vesper", "Nocturna", "Veludo"),
    ("uivo-negro", "Uivo-Negro", "Lobo", "Kragor", "Chefe-Alfa Fenrir Krag", "Forja-Funda", "Alvura"),
    ("forja-funda", "Forja-Funda", "Urso", "Brundor", "Grão-Senhor Torin Pedra-Firme", "Uivo-Negro", "Veludo"),
    ("veludo", "Veludo", "Gato", "Miravelle", "Duque Cassian Mirel", "Solária", "Escória"),
    ("nocturna", "Nocturna", "Morcego", "Nyxar", "Arconte Malakor", "Escória", "Solária"),
)
GOD_IMAGES = {"Aureon": "aureon", "Lânis": "lanis", "Vexis": "vexis",
              "Kragor": "kragor", "Brundor": "brundor", "Miravelle": "miravelle", "Nyxar": "nyxar"}
PLAYER_STYLE = STYLE.replace("GUIA DO MESTRE · SPOILERS", "GUIA DO JOGADOR") + """
@page :first { margin:0; }
.player-cover { height:297mm; width:210mm; padding:16mm 14mm; break-after:page; }
.cover-frame { height:100%; border:1.5pt solid var(--gold); padding:10mm 6mm;
  display:flex; flex-direction:column; justify-content:space-between; gap:5mm; text-align:center; }
.cover-frame h1 { font-size:42pt; letter-spacing:.04em; margin:3mm 0; }
.cover-subtitle { font-size:24pt; color:var(--red); margin:0; }
.cover-frame .kicker { line-height:1.6; }
.cover-art { margin:0; }
.cover-art img { width:100%; height:auto; border:1pt solid var(--gold); }
.cover-art figcaption { margin-top:3mm; }
.cover-frame .lead { font-size:13pt; margin:0; }
.cover-author { color:var(--red); font-size:11pt; }
.people { font-size:9.3pt; line-height:1.35; }
.people p { margin:1.8mm 0; }
.people h3 { margin:2.5mm 0 1.5mm; font-size:11.5pt; }
.people li { margin-bottom:1mm; }
.people figure { margin:2mm 0; }
.people figure img { width:100%; max-height:105mm; }
.people .identity { display:grid; grid-template-columns:1fr 1fr; gap:1.5mm 5mm;
  padding:2.5mm 3mm; background:#e8dbc0; border-left:3pt solid var(--gold); }
.people .identity p { margin:0; }
.attributes { color:var(--red); font-size:11pt; font-weight:bold; padding:2mm 0; }
.curse { break-inside:avoid; margin:2mm 0 3mm; padding:2mm 3mm; border-left:2pt solid var(--gold); background:#eaddc3; }
.curse h3 { margin:0 0 1mm; font-size:11pt; }
.curse p { margin:0; font-size:9.3pt; line-height:1.35; }
.god figure img { width:100%; max-height:116mm; }
.god blockquote { margin:3mm 0; padding:2mm 4mm; border-left:3pt solid var(--gold); }
.toc li { padding:.9mm 0; font-size:9pt; }
.myth h3 { margin-top:5mm; }
@media screen { .player-cover { width:100%; height:auto; padding:0; }
  .cover-frame { min-height:250mm; } }
"""


def md(text):
    return markdown.markdown(text, extensions=["tables"])


def sections(path):
    parts = re.split(r"^## ", path.read_text(encoding="utf-8"), flags=re.MULTILINE)
    return parts[0], [part.split("\n", 1) for part in parts[1:]]


def heading(anchor, title, kind="capitulo"):
    return f'<h2 id="{anchor}" data-index="{kind}">{escape(title)}</h2>'


def chapter(anchor, title, content, css=""):
    return f'<section class="chapter {css}">{heading(anchor, title)}{content}</section>'


def art(stem, caption):
    return (f'<figure><img src="_print/{stem}.jpg" alt="{escape(caption, quote=True)}">'
            f'<figcaption>{escape(caption)}</figcaption></figure>')


def optimize_art():
    for path in [*sorted((FOLDER / "ilustracoes").glob("*.png")), FOLDER / "capa_deuses_humanos.png",
                 ROOT / "mapa-Beastheim-ilustrado.png"]:
        with Image.open(path) as original:
            image = ImageOps.exif_transpose(original).convert("RGB")
            image.thumbnail((1400, 1400), Image.Resampling.LANCZOS)
            image.save(FOLDER / "_print" / (path.stem + ".jpg"), quality=90, optimize=True)
    required = [f"povo_{item[0]}" for item in KINGDOMS]
    required += [f"deus_{stem}" for stem in GOD_IMAGES.values()]
    for stem in required:
        if not (FOLDER / "_print" / (stem + ".jpg")).is_file():
            raise FileNotFoundError(f"Ilustração ausente: {stem}")


def cover_section():
    return (
        '<section class="player-cover" aria-label="Capa"><div class="cover-frame">'
        '<header><div class="kicker">Cenário de fantasia sombria para Tormenta20</div>'
        '<h1>BEASTHEIM</h1><p class="cover-subtitle">Guia do Jogador</p></header>'
        '<figure class="cover-art"><img src="_print/capa_deuses_humanos.jpg" '
        'alt="Os sete deuses de Beastheim em formas humanas, reunidos em um pórtico dourado">'
        '<figcaption>Vexis · Brundor · Lânis · Aureon · Kragor · Miravelle · Nyxar</figcaption></figure>'
        '<p class="lead">Sete reinos. Três formas. Uma história para viver.</p>'
        '<p>Reinos, povos, formas, deuses e o mito da criação.</p>'
        '<footer><p class="kicker">Um cenário criado por</p>'
        '<p class="cover-author">Marcelo Rodrigo Kroehne Junior</p>'
        '<p class="cap">O Tratado das Sete Coroas aguarda os seus emissários.</p></footer>'
        '</div></section>'
    )


def compile_guide():
    optimize_art()
    editorial = BeautifulSoup((FOLDER / "conteudo_editorial.html").read_text(encoding="utf-8"), "html.parser")
    welcome, creation, closing = map(str, editorial.select("section"))
    race_intro, race_sections = sections(ROOT / "racas.md")
    races = {title.split(" — ")[1]: (title, body) for title, body in race_sections[1:]}
    modifiers = BeautifulSoup(md(race_sections[0][1]), "html.parser")
    attributes = {row.select("td")[0].get_text(): row.select("td")[1].get_text()
                  for row in modifiers.select("tbody tr")}
    _, culture_sections = sections(FOLDER / "povos.md")
    cultures = dict(culture_sections)
    curse_table = BeautifulSoup(md((ROOT / "Deuses" / "maldicoes.md").read_text(encoding="utf-8")), "html.parser")
    curses = {name: [] for _, name, *_ in KINGDOMS}
    for row in curse_table.select("tbody tr"):
        cells = row.select("td")
        origin = cells[0].strong.get_text(strip=True)
        curses[origin].append(cells)
    god_intro, god_sections = sections(ROOT / "Deuses" / "deuses.md")
    gods = {title.split(",")[0]: (title, body) for title, body in god_sections}
    overview = []
    dossiers = []
    for slug, name, animal, god, ruler, ally, rival in KINGDOMS:
        race_title, race_body = races[name]
        race_soup = BeautifulSoup(md(race_body), "html.parser")
        synergy = race_soup.p.get_text().split(":", 1)[1].strip()
        race_soup.p.decompose()
        overview.append(f'<tr><td><a href="#povo-{slug}">{name}</a></td><td>{animal}</td>'
                        f'<td>{synergy}</td><td>{ruler}</td><td>{ally} / {rival}</td></tr>')
        identity = (f'<div class="identity"><p><b>Governante:</b> {ruler}</p>'
                    f'<p><b>Patrono:</b> <a href="#deus-{GOD_IMAGES[god]}">{god}</a></p>'
                    f'<p><b>Forma:</b> {animal} · <b>Classe de sinergia:</b> {synergy}</p>'
                    f'<p><b>Aliado:</b> {ally} · <b>Rival:</b> {rival}</p></div>')
        body = identity + art(f"povo_{slug}", f"{name}: forma híbrida e representação da forma animal.")
        body += md(cultures[name])
        body += f'<h3>Modificadores de atributos</h3><div class="attributes">{escape(attributes[animal])}</div>'
        body += "<h3>Habilidades raciais — formas híbrida e animal</h3>" + str(race_soup)
        body += f'<p class="cap">Outra fé? Consulte <a href="#devocao-{slug}">as consequências para {name}</a>.</p>'
        dossiers.append(f'<section class="chapter people" data-people="{slug}">'
                        f'{heading("povo-" + slug, race_title)}{body}</section>')
        if len(curses[name]) != 6:
            raise ValueError(f"Esperadas seis combinações de devoção para {name}.")
        cards = []
        for cells in curses[name]:
            deity, level, title = [cell.get_text(" ", strip=True) for cell in cells[1:4]]
            cards.append(f'<article class="curse" data-curse="{slug}:{escape(deity)}">'
                         f'<h3>{escape(deity)} — {escape(title)} <small>· Nível {level}</small></h3>'
                         f'<p>{cells[4].decode_contents()}</p></article>')
        dossiers.append(chapter("devocao-" + slug, f"{name} — devoção a outros deuses",
            '<p>Escolha somente a entrada do deus cultuado. O nível é o valor da tabela de maldições, '
            'não o nível de classe. “Sem consequência” não cancela obrigações religiosas.</p>'
            + "".join(cards)))
    atlas = chapter("atlas", "Mapa e relações entre as coroas",
        '<figure class="map"><img src="_print/mapa-Beastheim-ilustrado.jpg" '
        'alt="Mapa ilustrado da superfície de Beastheim, com os seis reinos e suas capitais">'
        '<figcaption>Mapa artístico da superfície, com nomes de reinos e capitais. Sem escala numérica.</figcaption></figure>'
        '<table><thead><tr><th>Reino</th><th>Forma</th><th>Sinergia</th><th>Governante</th>'
        '<th>Aliado / rival</th></tr></thead><tbody>' + "".join(overview) + "</tbody></table>"
        '<p>Estas relações são posições das coroas, não obrigações pessoais. As listas são vistas '
        'de cada reino: não presuma que toda aliança ou rivalidade seja recíproca.</p>')
    history_text = (ROOT / "historia_e_ganchos_de_campanha_beastheim.md").read_text(encoding="utf-8")
    history = BeautifulSoup(md(history_text.split("## Pontos-Chave", 1)[0]), "html.parser")
    history.h1.decompose()
    for tag in history.select("h3"):
        tag.name = "h4"
    for tag in history.select("h2"):
        tag.name = "h3"
    peace = chapter("vinte-anos", "Os 20 Anos de Paz em Beastheim", str(history))
    rules = BeautifulSoup(md(race_intro), "html.parser")
    rules.h1.decompose()
    people_intro = chapter("povos", "Povos e formas animais",
        '<h3 id="tres-formas">Uma pessoa, três formas</h3>' + str(rules)
        + '<p>As ilustrações dos povos colocam a forma híbrida e a animal lado a lado para comparação; '
        'a forma humana também está disponível a todos os habitantes. Isso não concede um companheiro '
        'animal nem cria pessoas separadas.</p>'
        + '<p>Os modificadores raciais são somados aos atributos base, independentemente da forma atual. '
        'Escolher outra divindade não troca sua forma animal.</p>'
        + '<h3>O que acertar antes de jogar</h3>'
        '<p>Os textos autorais nem sempre definem a ação de transformação, a interação com equipamento, '
        'a CD das habilidades ou todos os limites de frequência e alcance. Leiam a habilidade completa '
        'e registrem a decisão da mesa antes de usá-la. Este guia não cria respostas mecânicas novas '
        'para preencher essas lacunas.</p>' + str(modifiers), "forms-reference")
    deity_rules = BeautifulSoup(md(god_intro), "html.parser")
    deity_rules.h1.decompose()
    god_chapters = [chapter("deuses", "Os Sete Deuses",
        '<p>Quatro pilares primordiais e três deuses nascidos das tensões do mundo moldam as crenças '
        'de Beastheim. Origem, classe e divindade são escolhas distintas.</p>' + str(deity_rules)
        + '<p>As páginas seguintes apresentam reino, forma, domínios, símbolo, dogma, obrigações e '
        'poderes disponíveis de cada divindade. Os nomes dos poderes são referências: os efeitos '
        'devem ser consultados no material de regras adotado pela mesa.</p>'
        '<h3>Devoção fora do próprio reino</h3>'
        '<p>Escolha a divindade e retorne à seção de devoção do seu reino de nascimento. Aplique '
        'somente essa combinação. O patrono do próprio reino não tem entrada adicional na tabela. '
        '“Sem consequência” significa ausência de efeito extra por essa combinação, não ausência de fé.</p>'
        '<div class="notice"><b>Texto incompleto ou ambíguo?</b> Combine com o mestre os detalhes não definidos, '
        'inclusive a escolha entre duração em turnos ou pela cena quando indicada. Não some punições '
        'de outros deuses nem invente custos adicionais.</div>')]
    for _, _, _, god, *_ in KINGDOMS:
        title, body = gods[god]
        stem = GOD_IMAGES[god]
        god_chapters.append(chapter("deus-" + stem, title,
            art("deus_" + stem, f"{god} em seu aspecto divino.") + md(body), "god"))
    myth = BeautifulSoup(md((ROOT / "Deuses" / "o_mito_de_origem_de_beastheim.md").read_text(encoding="utf-8")), "html.parser")
    myth.h1.decompose()
    for tag in myth.select("h3"):
        tag.name = "h4"
    for tag in myth.select("h2"):
        tag.name = "h3"
    myth_chapter = chapter("mito", "O Espelho, a Fera e a Cinza",
        '<p class="lead">O mito da criação de Beastheim.</p>' + str(myth), "myth")
    cover = cover_section()
    return ('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width, initial-scale=1">'
            '<title>Beastheim — Guia do Jogador</title><style>' + PLAYER_STYLE + '</style></head><body>'
            + cover + '<nav class="toc" aria-label="Sumário"><!-- TOC_START --><!-- TOC_END --></nav>'
            + welcome + creation + atlas + peace + people_intro + "".join(dossiers)
            + "".join(god_chapters) + myth_chapter + closing + "</body></html>\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--rebuild", action="store_true", help="Replace the HTML, including manual edits.")
    args = parser.parse_args()
    if SOURCE.exists() and not args.rebuild:
        parser.error("HTML existente. Use --rebuild apenas para substituir suas edições manuais.")
    SOURCE.write_text(compile_guide(), encoding="utf-8")
    print(f"Guia montado: {SOURCE}")


if __name__ == "__main__":
    main()

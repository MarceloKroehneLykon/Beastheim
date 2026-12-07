"""Compile original setting sources into the editable master guide."""

import argparse
from html import escape
from pathlib import Path
import re

from bs4 import BeautifulSoup
import markdown
from PIL import Image, ImageOps

FOLDER = Path(__file__).resolve().parent
ROOT = FOLDER.parent
SOURCE = FOLDER / "guia_do_mestre.html"
KINGDOMS = (
    ("solaria", "Solária", ("guarda_da_alvorada", "paladina_das_estradas", "sacerdotisa_dos_juramentos")),
    ("alvura", "Alvura", ("guarda_dos_peregrinos", "sacerdotisa_das_mil_curas", "sacerdote_da_mesa_neutra")),
    ("escoria", "Escória", ("guarda_das_galerias", "mensageira_dos_dutos", "mestre_da_vidraria_de_ecos")),
    ("uivo-negro", "Uivo-Negro", ("guarda_da_matilha", "guia_do_gelo_vivo", "guardia_dos_ritos")),
    ("forja-funda", "Forja-Funda", ("guarda_dos_portoes", "ferreiro_das_familias", "capita_das_eclusas")),
    ("veludo", "Veludo", ("guarda_dos_saloes", "musicista_do_veu", "mediadora_dos_jardins")),
    ("nocturna", "Nocturna", ("guarda_dos_campanarios", "escriba_das_reliquias", "mestra_das_passagens")),
)

STYLE = """
@page { size:A4; margin:16mm 14mm;
  @top-left { content:"BEASTHEIM"; font:8pt Georgia,serif; color:#741e26; }
  @top-right { content:"GUIA DO MESTRE · SPOILERS"; font:7pt Georgia,serif; color:#745931; }
  @bottom-center { content:"— " counter(page) " —"; font:9pt Georgia,serif; color:#741e26; }
}
@page :first {
  @top-left { content:none; }
  @top-right { content:none; }
  @bottom-center { content:none; }
}
:root { --paper:#f1e7cf; --red:#741e26; --gold:#aa8744; --ink:#29251e; }
* { box-sizing:border-box; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
html { background:var(--paper); }
body { margin:0; color:var(--ink); font:9.7pt/1.43 Georgia,"Times New Roman",serif;
       background:linear-gradient(#eadbc3,var(--paper) 22%,var(--paper) 78%,#e5d6bb); }
p { margin:2.2mm 0; orphans:3; widows:3; }
h1,h2,h3,h4 { line-height:1.18; break-after:avoid; }
h1 { font-size:34pt; color:var(--red); }
h2 { font-size:20pt; color:var(--red); border-bottom:1.4pt solid var(--gold); padding-bottom:2mm; margin:0 0 4mm; }
h3 { font-size:13pt; color:var(--red); margin:4mm 0 2mm; }
h4 { font-size:11pt; color:var(--red); }
a { color:var(--red); text-decoration:none; overflow-wrap:anywhere; }
ul,ol { padding-left:6mm; margin:2mm 0; }
li { margin-bottom:1.5mm; orphans:2; widows:2; }
table { width:100%; border-collapse:collapse; margin:3mm 0; font-size:8.8pt; }
th { background:var(--red); color:#fff9ee; font-weight:bold; text-align:left; }
td,th { border:.6pt solid #b9a37a; padding:2mm; vertical-align:top; overflow-wrap:anywhere; }
tr { break-inside:avoid; }
thead { display:table-header-group; }
figure { margin:3mm 0; break-inside:avoid; text-align:center; }
img { max-width:100%; display:block; margin:auto; object-fit:contain; }
figcaption,.cap { color:#65553e; font-size:8.5pt; line-height:1.35; margin-top:2mm; }
.chapter,.section,.part,.npc-profile,.combat { break-before:page; }
.chapter>.combat:first-of-type { break-before:auto; }
.cover { height:255mm; border:2pt solid var(--gold); padding:12mm; text-align:center;
         display:flex; flex-direction:column; justify-content:center; gap:3mm; break-after:page; }
.cover img { max-height:95mm; }
.cover h1 { margin:4mm 0; }
.kicker,.badge,.skicker { font-size:8.5pt; letter-spacing:.12em; text-transform:uppercase; color:#745931; }
.lead { font-size:13pt; font-style:italic; color:#665137; }
.part-banner .kicker { display:none; }
.deity,.notice { border-left:3pt solid var(--gold); padding:3mm 4mm; background:#e8dbc0; margin:3mm 0; }
.dname { font-weight:bold; color:var(--red); }
.dquote { font-style:italic; }
.secret { background:#30271f; color:#fff6df; border:1.2pt solid var(--gold); padding:4mm; margin:3mm 0; }
.secret h3 { color:#f9dc9d; margin-top:0; }
.secret b,.secret .skicker { color:#f9dc9d; }
.secret p { font-size:9.7pt; }
.duo { display:flex; gap:5mm; align-items:start; }
.duo figure { flex:1; min-width:0; }
.duo img { max-height:80mm; }
.map img,.plate>img { max-height:125mm; }
.portrait img { max-height:74mm; }
.npc-profile>h3,.combat>h3 { color:#fff6df; background:var(--red); padding:3mm 4mm; font-size:15pt; margin:0 0 3mm; }
.npc-profile>h3 small,.combat>h3 small { display:block; font-size:10pt; margin-top:1mm; font-weight:normal; }
.combat table { text-align:center; margin:2.5mm 0; }
.combat th { text-align:center; font-size:9pt; }
.combat td { font-size:14pt; font-weight:bold; background:#e9dcbd; }
.combat table:first-of-type td:last-child { font-size:10pt; }
.combat[data-highland-creature] { font-size:9.5pt; line-height:1.36; }
.combat[data-highland-creature] p { margin:1.6mm 0; }
.combat[data-highland-creature] li { margin-bottom:1mm; }
.missing-art { padding:3mm; border:1pt dashed #a68a59; font-size:9pt; color:#64523c; margin:3mm 0; }
.toc ol { list-style:none; padding:0; }
.toc li { margin:0; padding:1.2mm 0; border-bottom:.5pt dotted #bca880; break-inside:avoid; }
.toc a { display:flex; gap:4mm; justify-content:space-between; }
.toc .page { flex:none; min-width:9mm; text-align:right; }
.toc .nested { padding-left:5mm; font-size:9pt; }
.toc h2 { break-before:page; }
.form-lines td { height:9mm; }
.forms-reference { font-size:9.3pt; line-height:1.35; }
.forms-reference p { margin:1.6mm 0; }
.forms-reference h3 { margin:3mm 0 1.5mm; }
.forms-reference table { break-inside:avoid; font-size:8.6pt; }
.forms-reference td,.forms-reference th { padding:1.4mm; }
[data-event] { break-inside:avoid; }
@media screen { body { max-width:210mm; margin:8mm auto; padding:16mm 14mm; box-shadow:0 2px 18px #665b4855; }
  .chapter,.section,.part,.npc-profile,.combat { margin-top:12mm; }
  .toc { margin-top:12mm; } }
@media print { html,body { background:transparent; } }
"""


def render_markdown(text, directory):
    soup = BeautifulSoup(markdown.markdown(text, extensions=["tables"]), "html.parser")
    for link in soup.select("a[href]"):
        target = link["href"]
        if not target.startswith(("#", "http:", "https:", "mailto:")):
            path = (directory / target).resolve()
            if not path.is_file():
                raise FileNotFoundError(f"Referência local ausente: {path}")
            link["href"] = Path.relative_to(path, ROOT).as_posix()
            link["href"] = "../" + link["href"]
    return str(soup)


def npc_sections(path):
    text = path.read_text(encoding="utf-8")
    sections = re.split(r"^## ", text, flags=re.MULTILINE)
    profiles = []
    for section in sections[1:]:
        title, content = section.split("\n", 1)
        if "### Ficha de combate" not in content:
            raise ValueError(f"Ficha ausente: {path}: {title}")
        biography, combat = content.split("### Ficha de combate", 1)
        combat = combat.split("### Prompt de ilustração", 1)[0].strip()
        profiles.append((re.sub(r"^\d+\.\s*", "", title), biography.strip(), combat))
    if len(profiles) != 4:
        raise ValueError(f"Esperados quatro NPCs em {path}.")
    return sections[0], profiles


def optimize_image(source, name):
    target = FOLDER / "_print" / (name + ".jpg")
    target.parent.mkdir(exist_ok=True)
    with Image.open(source) as original:
        image = ImageOps.exif_transpose(original).convert("RGB")
        image.thumbnail((1400, 1400), Image.Resampling.LANCZOS)
        image.save(target, quality=90, optimize=True)
    return "_print/" + target.name


def heading(anchor, title, kind="capitulo", tag="h2"):
    return f'<{tag} id="{anchor}" data-index="{kind}">{escape(title)}</{tag}>'


def chapter(anchor, title, content, css=""):
    classes = "chapter" + (" " + css if css else "")
    return f'<section class="{classes}">{heading(anchor, title)}\n{content}</section>'


def kingdom_dossier(slug, name, portraits):
    directory = ROOT / "reinos" / slug
    soup = BeautifulSoup((directory / "guia_do_reino.html").read_text(encoding="utf-8"), "html.parser")
    for image in soup.select("img[src]"):
        image["src"] = f"../reinos/{slug}/" + image["src"]
    cover = soup.select_one(".cover")
    ruler_figure = BeautifulSoup(str(cover.select_one("figure")), "html.parser").figure
    content = [str(cover.select_one(".tagline")), str(cover.select_one(".intro")), str(cover.select_one("table.info"))]
    for part in soup.select("body > .part"):
        for obsolete in part.select(".kicker, footer, .twoskins"):
            obsolete.decompose()
        for title in part.select("h2"):
            title.name = "h3"
        secret = part.select_one(".secret h3")
        if secret:
            secret["id"] = "segredo-" + slug
            secret["data-index"] = "segredo"
        for node in part.select("[style]"):
            del node["style"]
        if part.select_one(".duo"):
            note = soup.new_tag("p")
            note["class"] = "notice"
            note.string = "Galeria cultural: estas duas ilustrações representam habitantes típicos, não retratos dos NPCs nomeados abaixo."
            part.select_one(".duo").insert_before(note)
        content.append(str(part))
    introduction, profiles = npc_sections(directory / "habitantes_do_reino.md")
    introduction = re.sub(r"^# .*\n", "", introduction, count=1)
    introduction = re.sub(r"Os prompts são fornecidos[^.\n]*\.", "", introduction)
    introduction = re.sub(r"(?im)^.*(?:1536|1472|32 px).*\n?", "", introduction)
    content.append('<div class="notice"><h3>Habitantes e governante</h3>'
                   + render_markdown(introduction, directory) + "</div>")
    combats = []
    for index, (title, biography, combat) in enumerate(profiles, 1):
        npc_anchor = f"npc-{slug}-{index}"
        combat_anchor = f"ficha-{slug}-{index}"
        if index == 4:
            figure = str(ruler_figure)
        else:
            image_path = directory / "habitantes_ilustrados" / (portraits[index - 1] + ".png")
            image_src = optimize_image(image_path, slug + "-" + portraits[index - 1])
            figure = (f'<figure class="portrait"><img src="{image_src}" alt="{escape(title)}">'
                      f"<figcaption>{escape(title)}</figcaption></figure>")
        content.append(
            f'<article class="npc-profile" data-npc="{npc_anchor}">'
            + heading(npc_anchor, title, "npc", "h3")
            + figure + render_markdown(biography, directory)
            + f'<p><a href="#{combat_anchor}">Ficha completa de combate — p. <span data-page-ref="{combat_anchor}">—</span></a></p></article>'
        )
        combats.append(
            f'<article class="combat" data-combat="{combat_anchor}">'
            + heading(combat_anchor, title, "ficha", "h3")
            + render_markdown(combat, directory)
            + f'<p><a href="#{npc_anchor}">Descrição e retrato — p. <span data-page-ref="{npc_anchor}">—</span></a></p></article>'
        )
    dossier = BeautifulSoup(chapter("reino-" + slug, name, "\n".join(content)), "html.parser")
    dossier.section["data-kingdom"] = slug
    return str(dossier), "".join(combats)


def creature_chapter():
    source = FOLDER / "criaturas_das_terras_altas.md"
    sections = re.split(r"^## ", source.read_text(encoding="utf-8"), flags=re.MULTILINE)
    intro = re.sub(r"^# .*\n", "", sections[0], count=1)
    intro = intro.split("**Ilustrações pendentes:**", 1)[0]
    cards = []
    for index, section in enumerate(sections[1:], 1):
        title, content = section.split("\n", 1)
        content = content.split("### Prompt de ilustração", 1)[0]
        title = re.sub(r"^\d+\.\s*", "", title)
        cards.append(
            '<article class="combat" data-highland-creature="true">'
            + heading(f"criatura-terras-altas-{index}", title, "criatura", "h3")
            + '<div class="missing-art">Ilustração pendente — ficha completa; prompt disponível no Markdown das criaturas.</div>'
            + render_markdown(content, FOLDER) + "</article>"
        )
    if len(cards) != 5:
        raise ValueError("Esperadas exatamente cinco criaturas das Terras Altas.")
    rendered_intro = BeautifulSoup(render_markdown(intro, FOLDER), "html.parser")
    paragraphs = rendered_intro.select("p")
    common_rules = "".join(str(paragraph) for paragraph in paragraphs[1:])
    return (chapter("criaturas-terras-altas", "Bestiário das Terras Altas", str(paragraphs[0]) + "".join(cards)),
            common_rules)


def compile_guide():
    for filename in ("beastheim_logo.jpeg", "mapa-Beastheim-ilustrado.png", "mapa_subterraneo_escoria.jpg"):
        optimize_image(ROOT / filename, Path(filename).stem)
    dossiers, combats = [], []
    for slug, name, portraits in KINGDOMS:
        dossier, combat = kingdom_dossier(slug, name, portraits)
        dossiers.append(dossier)
        combats.append(combat)
    appendices = []
    documents = (
        ("mito", "O mito de origem", ROOT / "Deuses" / "o_mito_de_origem_de_beastheim.md", ""),
        ("deuses", "Divindades — referência atual", ROOT / "Deuses" / "deuses.md", ""),
        ("formas", "Raças e formas animais", ROOT / "racas.md",
         "A fonte não define dimensões dos cones, todas as CDs, o tempo de transformação, detalhes do equipamento ou o nível equivalente de NPCs. Combine esses pontos antes da cena; nunca use ND como nível racial."),
        ("maldicoes", "Maldições de origem e devoção", ROOT / "Deuses" / "maldicoes.md",
         "Tabela original integral. Nível nesta tabela indica a classificação da maldição, não o ND do personagem. Solária possui duas entradas de classificação 3 e nenhuma de 1; isso foi preservado. Durações alternativas como “1d4 turnos ou pela cena”, termos não definidos e gatilhos ambíguos exigem acordo de mesa; este guia não inventa correções silenciosas."),
        ("historia", "Vinte anos de paz e campanhas alternativas", ROOT / "historia_e_ganchos_de_campanha_beastheim.md",
         "Os ganchos a seguir são crises opcionais ou arcos posteriores. A outra caravana sagrada, a ordem de devotos amaldiçoados e o selo secreto não substituem a investigação principal de Dorian Vhal."),
    )
    for anchor, title, path, note in documents:
        text = path.read_text(encoding="utf-8")
        text = re.sub(r"^# .*\n", "", text, count=1)
        rendered = BeautifulSoup(render_markdown(text, path.parent), "html.parser")
        for subheading in rendered.select("h2, h3"):
            subheading.name = "h" + str(int(subheading.name[1]) + 1)
        body = (f'<p class="notice">{escape(note)}</p>' if note else "") + str(rendered)
        appendices.append(chapter(anchor, title, body, "forms-reference" if anchor == "formas" else ""))
    highlands = (FOLDER / "terras_altas.md").read_text(encoding="utf-8")
    highlands = re.sub(r"^# .*\n", "", highlands, count=1)
    rendered_highlands = BeautifulSoup(render_markdown(highlands, FOLDER), "html.parser")
    for title in rendered_highlands.select("h2, h3"):
        title.name = "h" + str(int(title.name[1]) + 1)
    creatures, common_rules = creature_chapter()
    editorial = (FOLDER / "conteudo_editorial.html").read_text(encoding="utf-8")
    tools = (FOLDER / "ferramentas_do_mestre.html").read_text(encoding="utf-8")
    cover = """<section class="cover">
<div class="kicker">Beastheim · Material reservado ao mestre</div>
<img src="_print/beastheim_logo.jpg" alt="Emblema de Beastheim">
<h1>Guia do Mestre</h1><p class="lead">As Sete Coroas e os Campos da Primeira Alvorada</p>
<p>Reinos, segredos, habitantes, campanha e criaturas de mana.</p>
<div class="notice"><b>AVISO DE SPOILERS</b><br>Contém a solução do mistério e informações desconhecidas pelos personagens.</div>
<p>28 NPCs · 5 criaturas das Terras Altas · 7 dossiês de reino</p></section>"""
    return (
        '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8">'
        '<meta name="viewport" content="width=device-width, initial-scale=1">'
        '<title>Beastheim — Guia do Mestre</title><style>' + STYLE + "</style></head><body>"
        + cover + '<nav class="toc" aria-label="Sumário"><!-- TOC_START --><!-- TOC_END --></nav>'
        + editorial + tools + "".join(dossiers)
        + chapter("terras-altas", "Terras Altas — O Tributo da Alvorada",
                  str(rendered_highlands) + "<h3>Regras comuns das criaturas</h3>" + common_rules)
        + creatures
        + chapter("fichas-habitantes", "Fichas de combate dos habitantes",
                  '<p>Forma humanoide com equipamento e bônus permanentes incluídos. As resistências estão separadas dos recursos. Não some automaticamente benefícios animais nem converta ND em nível. Os governantes são ND 15.</p>'
                  + "".join(combats)) + "".join(appendices)
        + "</body></html>\n"
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--rebuild", action="store_true", help="Recompile sources, replacing manual edits in the assembled HTML.")
    args = parser.parse_args()
    if SOURCE.exists() and not args.rebuild:
        raise FileExistsError("HTML já existe. Para manter suas edições, use gerar_pdf.py. --rebuild recompila e substitui o HTML.")
    rendered = compile_guide()
    SOURCE.write_text(rendered, encoding="utf-8")
    print(f"Guia montado: {SOURCE}")


if __name__ == "__main__":
    main()

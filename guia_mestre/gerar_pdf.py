"""Export the editable master guide without rebuilding its content."""

from html import escape
from pathlib import Path
import re
import subprocess
import sys
import tempfile

from bs4 import BeautifulSoup
from pypdf import PdfReader, PdfWriter

FOLDER = Path(__file__).resolve().parent
sys.path.insert(0, str(FOLDER.parent))
from bestiario.gerar_pdf import apply_page_background, find_browser

SOURCE = FOLDER / "guia_do_mestre.html"
OUTPUT = FOLDER / "Beastheim-Guia-do-Mestre.pdf"


def indexed_headings(source):
    soup = BeautifulSoup(source, "html.parser")
    headings = [(node["id"], node.get_text(" ", strip=True), node["data-index"])
                for node in soup.select("[data-index]")]
    anchors = [anchor for anchor, _, _ in headings]
    if len(anchors) != len(set(anchors)) or not headings:
        raise ValueError("Índice vazio ou âncoras duplicadas.")
    return headings


def with_pages(source, headings, locations, *,
               toc_title="Sumário do mestre",
               toc_intro="Capítulos, segredos, NPCs e fichas em ordem de leitura. As páginas são físicas, incluindo a capa e este sumário."):
    items = []
    for anchor, title, kind in headings:
        css = ' class="nested"' if kind != "capitulo" else ""
        page = locations.get(anchor, "—")
        items.append(f'<li{css}><a href="#{anchor}"><span>{escape(title)}</span>'
                     f'<span class="page" data-page-ref="{anchor}">{page}</span></a></li>')
    index = f'<h2>{escape(toc_title)}</h2><p>{escape(toc_intro)}</p><ol>' + "".join(items) + "</ol>"
    rendered, count = re.subn(r"<!-- TOC_START -->.*?<!-- TOC_END -->",
                             "<!-- TOC_START -->" + index + "<!-- TOC_END -->", source,
                             flags=re.DOTALL)
    if count != 1:
        raise ValueError("Bloco de sumário ausente ou duplicado.")
    soup = BeautifulSoup(rendered, "html.parser")
    for node in soup.select("[data-page-ref]"):
        anchor = node["data-page-ref"]
        if anchor not in {item[0] for item in headings}:
            raise ValueError(f"Referência de página sem destino indexado: {anchor}")
        node.string = str(locations.get(anchor, "—"))
    return str(soup) + "\n"


def locate_pages(pdf, headings):
    with PdfReader(pdf) as reader:
        locations = {}
        for anchor, _, _ in headings:
            destination = reader.named_destinations.get("/" + anchor)
            if destination is None:
                raise ValueError(f"Destino interno ausente: {anchor}")
            page = reader.get_destination_page_number(destination)
            if not 0 <= page < len(reader.pages):
                raise ValueError(f"Página inválida: {anchor}")
            locations[anchor] = page + 1
        return locations


def add_bookmarks(pdf, headings, locations, *,
                  title="Beastheim — Guia do Mestre",
                  subject="Sete reinos, NPCs, campanha e Terras Altas",
                  cover=None):
    bookmarked = pdf.with_name("guia-com-marcadores.pdf")
    with PdfReader(pdf) as reader, PdfWriter(clone_from=reader) as writer:
        if cover is not None:
            with PdfReader(cover) as original:
                writer.pages[0].replace_contents(None)
                writer.pages[0].mediabox = original.pages[0].mediabox
                writer.pages[0].merge_page(original.pages[0])
        parent = None
        for anchor, chapter_title, kind in headings:
            item = writer.add_outline_item(title=chapter_title, page_number=locations[anchor] - 1,
                                           parent=None if kind == "capitulo" else parent)
            if kind == "capitulo":
                parent = item
        writer.add_metadata({"/Title": title, "/Subject": subject})
        writer.write(bookmarked)
    bookmarked.replace(pdf)


def export_guide(source_path, output_path, *,
                 title="Beastheim — Guia do Mestre",
                 subject="Sete reinos, NPCs, campanha e Terras Altas",
                 toc_title="Sumário do mestre",
                 toc_intro="Capítulos, segredos, NPCs e fichas em ordem de leitura. As páginas são físicas, incluindo a capa e este sumário.",
                 cover=None):
    source = source_path.read_text(encoding="utf-8")
    headings = indexed_headings(source)
    browser = find_browser()
    locations = {}
    with tempfile.TemporaryDirectory(prefix="beastheim-guia-mestre-") as directory:
        temporary = Path(directory)
        html, pdf = temporary / "guia.html", temporary / "guia.pdf"
        for attempt in range(4):
            rendered = with_pages(source, headings, locations, toc_title=toc_title, toc_intro=toc_intro)
            base = escape(source_path.parent.as_uri() + "/", quote=True)
            html.write_text(rendered.replace("<head>", f'<head><base href="{base}">', 1), encoding="utf-8")
            with tempfile.TemporaryFile() as log:
                try:
                    subprocess.run(
                        [str(browser), "--headless", "--disable-gpu", "--no-first-run",
                         "--no-pdf-header-footer", f"--user-data-dir={temporary / 'edge-profile'}",
                         f"--print-to-pdf={pdf}", html.as_uri()],
                        check=True, timeout=180, stdout=log, stderr=log,
                    )
                except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as error:
                    log.seek(0)
                    raise RuntimeError("Falha ao imprimir o guia: " + str(error) + "\n"
                                       + log.read().decode("utf-8", errors="replace")) from error
            if not pdf.is_file():
                raise FileNotFoundError("Edge não produziu o PDF.")
            actual = locate_pages(pdf, headings)
            print(f"Passagem {attempt + 1}: {len(actual)} destinos localizados.")
            if actual == locations:
                apply_page_background(pdf)
                add_bookmarks(pdf, headings, actual, title=title, subject=subject, cover=cover)
                output_path.write_bytes(pdf.read_bytes())
                source_path.write_text(rendered, encoding="utf-8")
                print(f"PDF e HTML com paginação estável: {output_path}")
                break
            locations = actual
        else:
            raise RuntimeError("A paginação não estabilizou. Arquivos finais não foram alterados.")


def main():
    export_guide(SOURCE, OUTPUT)


if __name__ == "__main__":
    main()

"""Export the editable player guide, including its illustrated parchment cover."""

from pathlib import Path
import sys

FOLDER = Path(__file__).resolve().parent
sys.path.insert(0, str(FOLDER.parent))
from guia_mestre.gerar_pdf import export_guide


def main():
    export_guide(
        FOLDER / "guia_do_jogador.html",
        FOLDER.parent / "Beastheim-Guia-do-Jogador.pdf",
        title="Beastheim — Guia do Jogador",
        subject="Criação de personagens, povos, formas animais, deuses e mitologia; sem segredos da campanha",
        toc_title="Sumário do jogador",
        toc_intro="Capítulos em ordem de leitura. As páginas são físicas, incluindo a capa e este sumário.",
    )


if __name__ == "__main__":
    main()

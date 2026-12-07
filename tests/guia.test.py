import logging
from pathlib import Path

from pypdf import PdfReader

logging.getLogger("pypdf").setLevel(logging.CRITICAL)
root = Path(__file__).resolve().parent.parent
guide = PdfReader(root / "Beastheim-Guia-do-Jogador.pdf")
wolf = guide.pages[25].extract_text()
bear = guide.pages[26].extract_text()
rat = guide.pages[29].extract_text()
assert "+2 Constituição" in wolf and "+2 Vida" not in wolf
assert "+1 Constituição" in bear and "+1 Vida" not in bear
assert "Recebe bônus +2 em Furtividade." in rat
print("Constituição de Lobo e Urso e Furtividade do Rato confirmadas no guia.")

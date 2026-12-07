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
assert "Clérigos e Paladinos escolhem dois poderes diferentes." in guide.pages[6].extract_text()
for page in (7, 9, 11, 13, 15, 17, 19):
    text = guide.pages[page].extract_text()
    assert "Clérigos e Paladinos escolhem dois diferentes." in text
    assert "O devoto escolhe um dos poderes a seguir" not in text
print("Raças e escolhas de poderes concedidos confirmadas no guia.")

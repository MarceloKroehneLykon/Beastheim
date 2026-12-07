"""Gera os dados da ficha a partir das regras do repositório."""
import json
import re
from pathlib import Path

root = Path(__file__).resolve().parent.parent


def clean(text):
    return re.sub(r"\*+", "", text).strip()


curses = {}
for line in (root / "maldicoes.md").read_text(encoding="utf-8").splitlines():
    parts = [clean(part) for part in line.strip("|").split("|")]
    if len(parts) != 5 or not parts[2].isdigit():
        continue
    realm = parts[0].split(" (")[0]
    curses[realm + "|" + parts[1]] = {
        "level": int(parts[2]), "name": parts[3], "effect": parts[4]
    }

powers = {}
text = (root / "Deuses/deuses.md").read_text(encoding="utf-8")
for section in re.split(r"(?m)^## ", text)[1:]:
    name = section.split(",", 1)[0].strip()
    block = section.split("**Poderes disponíveis (escolha 1):**", 1)[1]
    powers[name] = re.findall(r"(?m)^- (.+)$", block)

assert len(curses) == 42 and len(powers) == 7
assert all(len(value) == 3 for value in powers.values())
data = {"curses": curses, "powers": powers}
(root / "ficha/dados.js").write_text(
    "var BEAST_DATA = " + json.dumps(data, ensure_ascii=False, indent=2) + ";\n",
    encoding="utf-8",
)

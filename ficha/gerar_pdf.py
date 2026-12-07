"""Gera a ficha AcroForm. Execute gerar_dados.py primeiro."""
import json
import re
from io import BytesIO
from pathlib import Path

from pypdf import PdfReader, PdfWriter
from pypdf.actions import JavaScript
from pypdf.generic import ArrayObject, BooleanObject, DictionaryObject, NameObject, TextStringObject
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
W, H = A4
buf = BytesIO()
c = canvas.Canvas(buf, pagesize=A4)
c.setTitle("Beastheim — Ficha de Personagem Editável")
c.setAuthor("Beastheim")
form = c.acroForm
gold = colors.HexColor("#9a6c34")
ink = colors.HexColor("#24201b")
fields = {}
outputs = []


def header(title, page):
    c.setFillColor(colors.HexColor("#22211f"))
    c.rect(0, H - 92, W, 92, fill=1, stroke=0)
    c.drawImage(str(ROOT / "beastheim_logo.jpeg"), (W - 72) / 2, H - 85, 72, 72, preserveAspectRatio=True)
    c.setFillColor(colors.HexColor("#dbc399"))
    c.setFont("Times-Bold", 20)
    c.drawString(38, H - 40, "BEASTHEIM")
    c.setFont("Helvetica", 8)
    c.drawString(38, H - 57, "AS SETE COROAS")
    c.setFont("Helvetica", 7)
    c.drawRightString(W - 38, H - 46, title.upper())
    c.setStrokeColor(gold)
    c.line(35, H - 102, W - 35, H - 102)
    c.setFillColor(ink)
    c.setFont("Helvetica", 8)
    c.drawCentredString(W / 2, 22, "BEASTHEIM  •  FICHA DE PERSONAGEM  •  " + str(page))


def heading(title, y):
    c.setFillColor(gold)
    c.setFont("Times-Bold", 13)
    c.drawString(38, y, title.upper())
    c.setStrokeColor(colors.HexColor("#b9a98e"))
    c.line(38, y - 5, W - 38, y - 5)


def field(name, label, x, y, width, height=23, value="", multiline=False, readonly=False, font_size=10):
    c.setFillColor(ink)
    c.setFont("Helvetica", 7)
    c.drawString(x, y + height + 3, label)
    flags = []
    if multiline:
        flags.append("multiline")
    if readonly:
        flags.append("readOnly")
        outputs.append(name)
    form.textfield(
        name=name, tooltip=label, x=x, y=y, width=width, height=height,
        value=value, fontName="Helvetica", fontSize=font_size,
        maxlen=10000,
        textColor=ink, fillColor=colors.HexColor("#f5f0e7") if readonly else colors.white,
        borderColor=colors.HexColor("#b3a68f"), borderWidth=0.6,
        forceBorder=True, fieldFlags=" ".join(flags),
    )
    fields[name] = value


def choice(name, label, x, y, width, values, value="", height=23):
    c.setFillColor(ink)
    c.setFont("Helvetica", 7)
    c.drawString(x, y + height + 3, label)
    value = value or "Selecione"
    form.choice(
        name=name, tooltip=label, x=x, y=y, width=width, height=height,
        options=["Selecione"] + values, value=value, fieldFlags="combo",
        fontName="Helvetica", fontSize=10, textColor=ink,
        fillColor=colors.white, borderColor=colors.HexColor("#b3a68f"),
        borderWidth=0.6, forceBorder=True,
    )
    fields[name] = value


data_source = (HERE / "dados.js").read_text(encoding="utf-8")
data = json.loads(data_source[len("var BEAST_DATA = "):].strip().rstrip(";"))
skills = [
    ("acrobacia", "Acrobacia", "Des", "*"), ("adestramento", "Adestramento", "Car", "†"),
    ("atletismo", "Atletismo", "For", ""), ("atuacao", "Atuação", "Car", "†"),
    ("cavalgar", "Cavalgar", "Des", ""), ("conhecimento", "Conhecimento", "Int", "†"),
    ("cura", "Cura", "Sab", ""), ("diplomacia", "Diplomacia", "Car", ""),
    ("enganacao", "Enganação", "Car", ""), ("fortitude", "Fortitude", "Con", ""),
    ("furtividade", "Furtividade", "Des", "*"), ("guerra", "Guerra", "Int", "†"),
    ("iniciativa", "Iniciativa", "Des", ""), ("intimidacao", "Intimidação", "Car", ""),
    ("intuicao", "Intuição", "Sab", ""), ("investigacao", "Investigação", "Int", ""),
    ("jogatina", "Jogatina", "Car", "†"), ("ladinagem", "Ladinagem", "Des", "†*"),
    ("luta", "Luta", "For", ""), ("misticismo", "Misticismo", "Int", "†"),
    ("nobreza", "Nobreza", "Int", "†"), ("oficio", "Ofício 1", "Int", "†"), ("oficio2", "Ofício 2", "Int", "†"),
    ("percepcao", "Percepção", "Sab", ""), ("pilotagem", "Pilotagem", "Des", "†"),
    ("pontaria", "Pontaria", "Des", ""), ("reflexos", "Reflexos", "Des", ""),
    ("religiao", "Religião", "Sab", "†"), ("sobrevivencia", "Sobrevivência", "Sab", ""),
    ("vontade", "Vontade", "Sab", "")
]

header("Identidade, devoção e atributos", 1)
heading("Identidade e destino", H - 125)
field("nome", "NOME DO PERSONAGEM", 38, 654, 250)
field("jogador", "JOGADOR", 298, 654, 165)
field("nivel", "NÍVEL (1–20)", 473, 654, 84, value="1")
choice("raca", "RAÇA / FORMA ANIMAL", 38, 602, 164, ["Leão", "Rato", "Ovelha", "Lobo", "Urso", "Gato", "Morcego"])
choice("classe", "CLASSE", 212, 602, 164, ["Bárbaro", "Paladino", "Guerreiro", "Ladino", "Bardo", "Mago", "Clérigo"])
choice("patrono", "DEIDADE CULTUADA", 386, 602, 171, list(data["powers"]))
field("reino", "REINO", 38, 554, 164, readonly=True)
field("criador", "CRIADOR DA RAÇA", 212, 554, 164, readonly=True)
field("sinergia", "SINERGIA (CLASSE LIVRE)", 386, 554, 171, readonly=True, font_size=8)
field("origem", "ORIGEM", 38, 506, 164)
choice("animal", "FORMA ANIMAL ATIVA", 212, 506, 164, ["Não", "Sim"], value="Não")
choice("urso_pericia", "URSO: BÔNUS EM", 386, 506, 171, ["luta", "pontaria"])
field("poder_opcoes", "PODERES CONCEDIDOS DISPONÍVEIS", 38, 461, 330, readonly=True, font_size=8)
field("poder", "PODER ESCOLHIDO", 378, 461, 179)
field("punicao", "PUNIÇÃO DIVINA — REFERÊNCIA AUTOMÁTICA", 38, 366, 519, height=73, multiline=True, readonly=True, font_size=8)
field("punicao_nota", "PUNIÇÃO ATIVA / OBSERVAÇÕES", 38, 305, 519, height=40, multiline=True, font_size=9)
heading("Atributos", 285)
for i, (name, label) in enumerate([("for", "FOR"), ("des", "DES"), ("con", "CON"), ("int", "INT"), ("sab", "SAB"), ("car", "CAR")]):
    field(name, label, 38 + i * 87, 247, 76, value="0")
heading("Vitalidade e defesa", 227)
for row, items in enumerate([
    [("pv_atual", "PV ATUAIS", ""), ("pv_max", "PV MÁXIMOS", None), ("pv_extra", "PV EXTRA", "0"), ("pm_atual", "PM ATUAIS", ""), ("pm_max", "PM MÁXIMOS", None), ("pm_extra", "PM EXTRA", "0")],
    [("defesa", "DEFESA", None), ("armadura", "ARMADURA", "0"), ("escudo", "ESCUDO", "0"), ("defesa_extra", "OUTROS DEF.", "0"), ("limite_dex", "LIMITE DES", ""), ("penalidade", "PENAL. ARM.", "0")],
    [("deslocamento", "DESLOC. BASE", "9"), ("desloc_extra", "DESLOC. EXTRA", "0"), ("desloc_total", "DESLOC. TOTAL", None)],
]):
    for i, (name, label, value) in enumerate(items):
        field(name, label, 38 + i * 87, 190 - row * 42, 76, value=value or "", readonly=value is None)
c.showPage()

header("Perícias e resistências", 2)
c.setFillColor(ink); c.setFont("Helvetica", 8)
c.drawString(38, H - 119, "† Apenas treinada   * Penalidade de armadura   |   Total inclui metade do nível.")
for x, label in [(38, "PERÍCIA"), (240, "TREINO"), (318, "ATR."), (378, "OUTROS"), (452, "TOTAL")]:
    c.drawString(x, H - 139, label)
for i, (name, label, attr, marks) in enumerate(skills):
    y = H - 161 - i * 18
    c.setFont("Helvetica", 8); c.setFillColor(ink)
    c.drawString(38, y + 4, label + (" " + marks if marks else "") + " (" + attr + ")")
    choice(name + "_treino", "", 240, y, 65, ["Não", "Sim"], value="Não", height=16)
    field(name + "_atributo", "", 318, y, 48, height=16, readonly=True, font_size=9)
    field(name + "_outros", "", 378, y, 60, height=16, value="0", font_size=9)
    field(name + "_total", "", 452, y, 64, height=16, readonly=True, font_size=9)
field("resistencias", "OUTRAS RESISTÊNCIAS / REDUÇÃO DE DANO", 38, 80, 519, height=43, multiline=True)
c.showPage()

header("Combate e poderes", 3)
heading("Armas e ataques", H - 125)
for i in range(1, 5):
    y = H - 172 - (i - 1) * 51
    for name, label, x, width in [("nome", "ARMA", 38, 150), ("ataque", "ATAQUE", 196, 60),
                                  ("dano", "DANO", 264, 76), ("critico", "CRÍTICO", 348, 60),
                                  ("alcance", "ALCANCE / NOTAS", 416, 141)]:
        field("arma" + str(i) + "_" + name, label, x, y, width)
heading("Herança e poderes", 443)
field("habilidades_raca", "HABILIDADES RACIAIS / FORMA ANIMAL", 38, 315, 250, height=105, multiline=True, font_size=9)
field("habilidades_classe", "HABILIDADES DE CLASSE / PODERES", 307, 315, 250, height=105, multiline=True, font_size=9)
field("magias", "MAGIAS, CDs E RECURSOS", 38, 155, 250, height=130, multiline=True, font_size=9)
field("obrigacoes", "OBRIGAÇÕES E RESTRIÇÕES", 307, 155, 250, height=130, multiline=True, font_size=9)
c.showPage()

header("Equipamento e jornada", 4)
heading("Equipamento e jornada", H - 125)
field("dinheiro", "DINHEIRO / TESOUROS", 38, 650, 165)
field("oficio_nome", "OFÍCIO 1 / ESPECIALIDADE", 215, 650, 165)
field("oficio2_nome", "OFÍCIO 2 / ESPECIALIDADE", 392, 650, 165)
field("inventario", "INVENTÁRIO E CARGA", 38, 390, 250, height=235, multiline=True, font_size=10)
field("notas", "ANOTAÇÕES DE CAMPANHA", 307, 390, 250, height=235, multiline=True, font_size=10)
c.setFillColor(ink); c.setFont("Helvetica", 9)
text = c.beginText(38, 346)
for line in [
    "Use um leitor com suporte a JavaScript AcroForm para recálculos automáticos.",
    "Caso contrário, use a ficha web offline; ela também permite imprimir e exportar.",
    "Preencha bônus condicionais e efeitos de maldição em Outros ou nas anotações.",
    "Mago usa a progressão de Arcanista (caminho Mago). Apenas uma classe por ficha.",
]:
    text.textLine(line)
c.drawText(text)
c.save()

reader = PdfReader(BytesIO(buf.getvalue()))
writer = PdfWriter()
writer.clone_document_from_reader(reader)
doc_js = (HERE / "regras.js").read_text(encoding="utf-8") + "\n" + data_source
doc_js += "\nfunction beastCalculate(doc, key) { var v = {}; var names = " + json.dumps(list(fields), ensure_ascii=False) + ";"
doc_js += " for (var i=0;i<names.length;i++){var f=doc.getField(names[i]); if(f) v[names[i]]=f.value;}"
doc_js += " return Beast.calculate(v, BEAST_DATA)[key]; }\n"
writer.add_open_action(JavaScript(doc_js))
acro = writer._root_object["/AcroForm"].get_object()
references = {}
numeric_fields = {
    "nivel", "for", "des", "con", "int", "sab", "car", "pv_atual", "pv_extra",
    "pm_atual", "pm_extra", "armadura", "escudo", "defesa_extra", "limite_dex",
    "penalidade", "deslocamento", "desloc_extra",
} | {name + "_outros" for name, _, _, _ in skills}
for ref in acro["/Fields"]:
    obj = ref.get_object()
    references[str(obj["/T"])] = ref
    name = str(obj["/T"])
    if name in outputs:
        action = DictionaryObject({
            NameObject("/S"): NameObject("/JavaScript"),
            NameObject("/JS"): TextStringObject('event.value = beastCalculate(this, ' + json.dumps(name) + ');'),
        })
        obj[NameObject("/AA")] = DictionaryObject({NameObject("/C"): action})
    elif name in numeric_fields:
        integer = name not in {"deslocamento", "desloc_extra"}
        pattern = r"^-?\d+$" if integer else r"^-?\d+(\.\d+)?$"
        script = "var s=String(event.value); if (s !== '' && !/" + pattern + "/.test(s)) { app.alert('Informe um número válido.'); event.rc=false; }"
        if name == "nivel":
            script += " else if (s === '' || Number(s) < 1 || Number(s) > 20) { app.alert('O nível deve estar entre 1 e 20.'); event.rc=false; }"
        if name == "penalidade":
            script += " else if (Number(s) > 0) { app.alert('Informe a penalidade como número negativo ou zero.'); event.rc=false; }"
        action = DictionaryObject({
            NameObject("/S"): NameObject("/JavaScript"),
            NameObject("/JS"): TextStringObject(script),
        })
        obj[NameObject("/AA")] = DictionaryObject({NameObject("/V"): action})
acro[NameObject("/CO")] = ArrayObject([references[name] for name in outputs])
acro[NameObject("/NeedAppearances")] = BooleanObject(False)
with (HERE / "Beastheim-Ficha-Editavel.pdf").open("wb") as target:
    writer.write(target)
print("PDF gerado:", len(fields), "campos,", len(outputs), "calculados.")

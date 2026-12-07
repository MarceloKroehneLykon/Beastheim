import json
import subprocess
from pathlib import Path
from pypdf import PdfReader

root = Path(__file__).resolve().parent.parent
reader = PdfReader(root / "ficha/Beastheim-Ficha-Editavel.pdf")
assert len(reader.pages) == 4
form = reader.trailer["/Root"]["/AcroForm"].get_object()
fields = {str(ref.get_object()["/T"]): ref.get_object() for ref in form["/Fields"]}
assert len(fields) == 187
assert list(fields["classe"]["/Opt"]) == [
    "Selecione", "Bárbaro", "Paladino", "Guerreiro", "Ladino", "Bardo", "Mago", "Clérigo"
]
outputs = [ref.get_object() for ref in form["/CO"]]
assert len(outputs) == 69
actions = {str(obj["/T"]): str(obj["/AA"]["/C"]["/JS"]) for obj in outputs}
validators = {name: str(obj["/AA"]["/V"]["/JS"]) for name, obj in fields.items()
              if "/AA" in obj and "/V" in obj["/AA"]}
names = reader.trailer["/Root"]["/Names"]["/JavaScript"]["/Names"]
document_script = str(names[1].get_object()["/JS"])

# Execute the actual embedded document and calculation scripts with an Acrobat-like getField stub.
script = r"""
const vm = require("node:vm"), assert = require("node:assert/strict");
let payload = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
let values = { nivel: "7", classe: "Guerreiro", raca: "Urso", patrono: "Miravelle",
  animal: "Sim", con: "3", des: "4", armadura: "5", limite_dex: "2",
  urso_pericia: "luta", luta_treino: "Sim", luta_outros: "1" };
let context = {event: {}, app: {alert: () => {}}, getField: name => ({value: values[name] || ""})};
vm.createContext(context);
vm.runInContext(payload.doc, context);
function calc(name) { context.event = {}; vm.runInContext(payload.actions[name], context); return context.event.value; }
assert.equal(calc("pv_max"), 85);
assert.equal(calc("pm_max"), 21);
assert.equal(calc("defesa"), 19);
assert.equal(calc("luta_total"), 10);
assert.match(calc("punicao"), /^Nível 5 — Ouro Sagrado:/);
values.nivel = "15";
assert.equal(calc("luta_total"), 16);
assert.equal(calc("pv_max"), 165);
function valid(name, value) { context.event = {value, rc: true}; vm.runInContext(payload.validators[name], context); return context.event.rc; }
assert.equal(valid("nivel", "21"), false);
assert.equal(valid("nivel", "7.5"), false);
assert.equal(valid("nivel", "7"), true);
assert.equal(valid("desloc_extra", "1.5"), true);
assert.equal(valid("con", "oops"), false);
assert.equal(valid("penalidade", "2"), false);
console.log("Ações JavaScript incorporadas ao PDF verificadas.");
"""
subprocess.run(
    ["node", "-e", script],
    input=json.dumps({"doc": document_script, "actions": actions, "validators": validators}, ensure_ascii=False),
    text=True, check=True,
)

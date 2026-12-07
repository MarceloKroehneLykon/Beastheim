const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const Beast = require("../ficha/regras.js");
const dataContext = {};
vm.runInNewContext(fs.readFileSync(__dirname + "/../ficha/dados.js", "utf8"), dataContext);
const data = dataContext.BEAST_DATA;

assert.deepEqual(Object.keys(Beast.classes), ["Bárbaro", "Paladino", "Guerreiro", "Ladino", "Bardo", "Mago", "Clérigo"]);
for (const [classe, [initial, progression, mana]] of Object.entries(Beast.classes)) {
  for (const nivel of [1, 2, 7, 15, 20]) {
    const r = Beast.calculate({ classe, nivel, con: 2 }, data);
    assert.equal(r.pv_max, initial + 2 + (nivel - 1) * (progression + 2), classe);
    assert.equal(r.pm_max, nivel * mana, classe);
  }
}
assert.equal(Beast.calculate({ classe: "Mago", nivel: 3, con: -10 }, data).pv_max, 3);
for (const [xp, level] of [
  [0, 1], [999, 1], [1000, 2], [2999, 2], [3000, 3],
  [189999, 19], [190000, 20], [250000, 20]
]) assert.equal(Beast.levelFromExperience(xp), level, String(xp));
assert.equal(Beast.experienceForLevel(1), 0);
assert.equal(Beast.experienceForLevel(2), 1000);
assert.equal(Beast.experienceForLevel(20), 190000);
assert.equal(Beast.experienceForLevel(25), 190000);
for (const [nivel, bonus] of [[1, 2], [6, 2], [7, 4], [14, 4], [15, 6], [20, 6]]) {
  const r = Beast.calculate({ nivel, des: 3, acrobacia_treino: true, acrobacia_outros: 1, penalidade: -2 }, data);
  assert.equal(r.acrobacia_total, Math.floor(nivel / 2) + 3 + bonus + 1 - 2);
}
assert.equal(Beast.calculate({ for: 3, penalidade: -4 }, data).atletismo_total, 3);
assert.equal(Beast.skills.find(s => s[0] === "atuacao")[3], true);
assert.equal(Beast.skills.find(s => s[0] === "jogatina")[3], true);
const expectedRacial = {
  "Leão": {for: 1, con: 1, car: 1},
  "Rato": {des: 3, car: -1},
  "Ovelha": {sab: 2, con: 1},
  "Lobo": {for: 1, con: 2},
  "Urso": {for: 2, con: 1},
  "Gato": {car: 2, con: 1},
  "Morcego": {int: 2, sab: 1}
};
for (const [race, bonuses] of Object.entries(expectedRacial)) {
  const result = Beast.calculate({ raca: race, for: 2, des: 2, con: 2, int: 2, sab: 2, car: 2 }, data);
  for (const attr of ["for", "des", "con", "int", "sab", "car"]) {
    assert.equal(result[attr + "_racial"], bonuses[attr] || 0, race + "/" + attr);
    assert.equal(result[attr + "_total"], 2 + (bonuses[attr] || 0), race + "/" + attr);
  }
}
assert.equal(Beast.calculate({ raca: "Rato", des: 1, car: 0 }, data).defesa, 14);
assert.equal(Beast.calculate({ raca: "Rato", des: 1, car: 0 }, data).car_total, -1);
assert.equal(Beast.calculate({ raca: "Lobo", classe: "Bárbaro", nivel: 3, con: 0 }, data).pv_max, 42);
const animal = Beast.calculate({
  nivel: 7, classe: "Guerreiro", raca: "Urso", patrono: "Miravelle",
  animal: "Sim", con: 3, des: 4, armadura: 5, limite_dex: 2,
  deslocamento: 9, desloc_extra: 1.5, urso_pericia: "luta", luta_treino: true
}, data);
assert.equal(animal.pv_max, 92);
assert.equal(animal.pm_max, 21);
assert.equal(animal.defesa, 19);
assert.equal(animal.luta_total, 11);
assert.equal(animal.desloc_total, 10.5);
assert.match(animal.punicao, /^Ouro Sagrado:/);
const sheep = Beast.calculate({ raca: "Ovelha", animal: "Sim", con: 2, des: 1 }, data);
assert.equal(sheep.defesa, 13);
assert.equal(sheep.fortitude_total, 5);
assert.equal(sheep.reflexos_total, 3);
assert.equal(Beast.calculate({ raca: "Ovelha", patrono: "Aureon" }, data).punicao.startsWith("Sem consequência:"), true);
assert.equal(Beast.calculate({ raca: "Ovelha", patrono: "Lânis" }, data).punicao, "Mesmo criador: sem punição divina.");
for (const [race, [realm, creator]] of Object.entries(Beast.races)) {
  for (const god of Object.keys(data.powers)) {
    if (god !== creator) assert.ok(data.curses[realm + "|" + god], race + " / " + god);
    assert.ok(Beast.calculate({ raca: race, patrono: god }, data).punicao);
  }
}
assert.equal(Object.values(data.powers).every(powers => powers.length === 3), true);
const expectedPowers = {
  "Leão": ["Ataques em Cone", "Guardião da Matilha", "Limite de Vigor"],
  "Rato": ["Mestre da Infiltração", "Mordida Pestilenta", "Roedor Implacável"],
  "Ovelha": ["Lã Protetora", "Absorção Arcana"],
  "Lobo": ["Sentidos de Caçador", "Poder das Quatro Luas", "Lua Nova", "Lua Crescente", "Lua Minguante", "Lua Cheia"],
  "Urso": ["Colosso da Montanha", "Investida Obstinada"],
  "Gato": ["Presença Hipnótica", "Beleza Felina", "Queda Suave"],
  "Morcego": ["Predador Noturno", "Mordida Sifão"]
};
for (const [race, names] of Object.entries(expectedPowers)) {
  const result = Beast.calculate({ raca: race }, data).poderes_raciais;
  for (const name of names) assert.ok(result.includes(name + ":"), race + "/" + name);
}
assert.match(Beast.calculate({ raca: "Lobo" }, data).poderes_raciais, /Lua Cheia/);
assert.match(Beast.calculate({ raca: "Rato" }, data).poderes_raciais, /bônus \+2 em Furtividade/);
const rat = { raca: "Rato", nivel: 3, des: 1, furtividade_treino: true, penalidade: -1 };
assert.equal(Beast.calculate(rat, data).furtividade_total, 6);
assert.equal(Beast.calculate({ ...rat, animal: "Sim" }, data).furtividade_total, 8);
assert.equal(Beast.calculate({ ...rat, animal: "Não" }, data).furtividade_total, 6);
assert.equal(Beast.calculate({ raca: "Ovelha", animal: "Não", con: 2, des: 1 }, data).fortitude_total, 3);
assert.equal(Beast.calculate({ raca: "Ovelha", animal: "Não", con: 2, des: 1 }, data).defesa, 11);
assert.equal(Beast.calculate({ raca: "Ovelha", animal: "Sim", con: 2, des: 1 }, data).reflexos_total, 3);
assert.deepEqual(Beast.racialSkillBonuses({ raca: "Rato", animal: "Sim" }, "furtividade"),
  [{ power: "Mestre da Infiltração", bonus: 2 }]);
assert.deepEqual(Beast.racialSkillBonuses({ raca: "Rato", animal: "Não" }, "furtividade"), []);
assert.deepEqual(Beast.racialSkillBonuses({ raca: "Ovelha", animal: "Sim" }, "fortitude"),
  [{ power: "Lã Protetora", bonus: 2 }]);
assert.deepEqual(Beast.racialSkillBonuses({ raca: "Urso", animal: "Sim", urso_pericia: "pontaria" }, "pontaria"),
  [{ power: "Colosso da Montanha", bonus: 2 }]);
assert.deepEqual(Beast.racialSkillBonuses({ raca: "Urso", animal: "Sim", urso_pericia: "pontaria" }, "luta"), []);
const bearWithoutForm = Beast.calculate({ raca: "Urso", animal: "Não", des: 1, urso_pericia: "luta" }, data);
const bearWithForm = Beast.calculate({ raca: "Urso", animal: "Sim", des: 1, urso_pericia: "luta" }, data);
assert.equal(bearWithForm.defesa - bearWithoutForm.defesa, 2);
assert.equal(bearWithForm.luta_total - bearWithoutForm.luta_total, 2);
assert.equal(bearWithForm.pontaria_total, bearWithoutForm.pontaria_total);
const bearRanged = Beast.calculate({ raca: "Urso", animal: "Sim", des: 1, urso_pericia: "pontaria" }, data);
assert.equal(bearRanged.pontaria_total - bearWithoutForm.pontaria_total, 2);
assert.equal(bearRanged.luta_total, bearWithoutForm.luta_total);
function curseDifference(values, skill) {
  const normal = Beast.calculate({ ...values, patrono: "" }, data);
  return Beast.calculate(values, data)[skill + "_total"] - normal[skill + "_total"];
}
assert.equal(curseDifference({ raca: "Leão", patrono: "Vexis" }, "furtividade"), -3);
assert.equal(curseDifference({ raca: "Leão", patrono: "Vexis", animal: "Sim" }, "furtividade"), -3);
assert.equal(curseDifference({ raca: "Urso", patrono: "Vexis" }, "atletismo"), -2);
assert.equal(curseDifference({ raca: "Urso", patrono: "Vexis" }, "luta"), 0);
assert.equal(curseDifference({ raca: "Urso", patrono: "Vexis", punicao_teste_forca: "Sim" }, "luta"), -2);
for (const [race, god, field, skills, penalty] of [
  ["Lobo", "Vexis", "punicao_lealdade", ["enganacao"], -2],
  ["Leão", "Miravelle", "punicao_orgulho", ["furtividade", "enganacao"], -2],
  ["Ovelha", "Miravelle", "punicao_la", ["diplomacia"], -1],
  ["Ovelha", "Vexis", "punicao_ouro", ["furtividade"], -2],
  ["Rato", "Kragor", "punicao_fome", ["fortitude"], -2]
]) {
  for (const skill of skills) {
    assert.equal(curseDifference({ raca: race, patrono: god }, skill), 0);
    assert.equal(curseDifference({ raca: race, patrono: god, [field]: "Sim" }, skill), penalty);
    assert.equal(curseDifference({ raca: race, patrono: god, [field]: true }, skill), penalty);
    assert.equal(curseDifference({ raca: race, patrono: god, [field]: "Não" }, skill), 0);
  }
}
assert.equal(curseDifference({ raca: "Rato", patrono: "Kragor", punicao_fome: "Sim", animal: "Sim" }, "furtividade"), 0);
assert.equal(curseDifference({ raca: "Ovelha", patrono: "Vexis", punicao_orgulho: "Sim" }, "enganacao"), 0);
const loadBase = { for: 2, des: 2, deslocamento: 9, penalidade: -2, acrobacia_outros: 1 };
const loadAtLimit = Beast.calculate({
  ...loadBase, item_1_quantidade: "2", item_1_peso: "7"
}, data);
assert.equal(loadAtLimit.carga_total, 14);
assert.equal(loadAtLimit.carga_limite, 14);
assert.equal(loadAtLimit.carga_maxima, 28);
assert.equal(loadAtLimit.desloc_total, 9);
assert.equal(loadAtLimit.penalidade_total, -2);
const overloaded = Beast.calculate({
  ...loadBase, item_1_quantidade: "2", item_1_peso: "7.5"
}, data);
assert.equal(overloaded.carga_total, 15);
assert.equal(overloaded.desloc_total, 6);
assert.equal(overloaded.penalidade_total, -7);
assert.equal(overloaded.acrobacia_total, -4);
assert.match(overloaded.carga_status, /Sobrecarregado/);
const maximumLoad = Beast.calculate({
  for: 2, item_1_quantidade: "2", item_1_peso: "14"
}, data);
assert.equal(maximumLoad.carga_total, maximumLoad.carga_maxima);
assert.match(maximumLoad.carga_status, /Sobrecarregado/);
const beyondMaximum = Beast.calculate({
  for: 2, item_1_quantidade: "2", item_1_peso: "14.5"
}, data);
assert.match(beyondMaximum.carga_status, /limite absoluto/);
assert.equal(Beast.calculate({ for: -2 }, data).carga_limite, 8);
const fractionalLoad = Beast.calculate({
  for: 0, item_1_quantidade: "39", item_1_peso: "0.25",
  item_2_quantidade: "1", item_2_peso: "0.25"
}, data);
assert.equal(fractionalLoad.item_1_subtotal, 9.75);
assert.equal(fractionalLoad.carga_total, 10);
assert.doesNotMatch(fractionalLoad.carga_status, /Sobrecarregado/);
const fractionalOverload = Beast.calculate({
  for: 0, item_1_quantidade: "41", item_1_peso: "0.25"
}, data);
assert.equal(fractionalOverload.carga_total, 10.25);
assert.match(fractionalOverload.carga_status, /Sobrecarregado/);
assert.equal(Beast.calculate({
  item_1_quantidade: "1", item_1_peso: "0.1",
  item_2_quantidade: "1", item_2_peso: "0.2"
}, data).carga_total, 0.3);

const t20Context = { Beast };
vm.runInNewContext(fs.readFileSync(__dirname + "/../ficha/regras_t20_dados.js", "utf8"), t20Context);
vm.runInNewContext(fs.readFileSync(__dirname + "/../ficha/regras_t20_magias.js", "utf8"), t20Context);
vm.runInNewContext(fs.readFileSync(__dirname + "/../ficha/regras_t20.js", "utf8"), t20Context);
const T20 = t20Context.T20Rules;
for (const [classe, caminho, expected] of [
  ["Mago", "Mago", 17], ["Mago", "Bruxo", 17], ["Mago", "Feiticeiro", 19],
  ["Bardo", "", 19], ["Clérigo", "", 16]
]) {
  const values = { classe, magias_caminho: caminho, nivel: 7 };
  assert.equal(T20.spellDC(values, { int_total: 4, car_total: 6, sab_total: 3 }), expected);
}
assert.equal(T20.spellDC({ classe: "Mago", magias_caminho: "Feiticeiro", magias_atributo: "sab", nivel: 2 }, { sab_total: -1 }), 10);
assert.equal(T20.spellDC({ classe: "Guerreiro", nivel: 1 }, {}), "");
assert.deepEqual(Array.from(T20.spellSchools()), ["Abjuração", "Adivinhação", "Conjuração", "Encantamento", "Evocação", "Ilusão", "Necromancia", "Transmutação"]);
for (const [level, circle] of [[1, 1], [5, 1], [6, 2], [9, 2], [10, 3], [14, 4], [20, 4]]) {
  assert.equal(T20.spellCircleAtLevel({ classe: "Bardo", nivel: level }), circle);
}
for (const [level, circle] of [[1, 1], [5, 2], [9, 3], [13, 4], [17, 5], [20, 5]]) {
  assert.equal(T20.spellCircleAtLevel({ classe: "Clérigo", nivel: level }), circle);
}
const bardSpellStatus = T20.spellValidation({
  classe: "Bardo", nivel: 6, bardo_escola_1: "Evocação", bardo_escola_2: "Abjuração", bardo_escola_3: "Ilusão",
  magias_circulo_1: "Luz", magias_circulo_2: "Bola de Fogo"
}, []);
assert.equal(bardSpellStatus.valid, true);
assert.equal(T20.spellValidation({
  classe: "Bardo", nivel: 5, bardo_escola_1: "Evocação", bardo_escola_2: "Abjuração", bardo_escola_3: "Ilusão",
  magias_circulo_2: "Bola de Fogo"
}, []).issues.some(issue => issue.severity === "invalid" && issue.message.includes("círculo máximo")), true);
assert.equal(T20.spellValidation({
  classe: "Bardo", nivel: 6, bardo_escola_1: "Evocação", bardo_escola_2: "Abjuração", bardo_escola_3: "Ilusão",
  magias_circulo_1: "Sono"
}, []).issues.some(issue => issue.message.includes("escola não escolhida")), true);
assert.equal(T20.spellValidation({
  classe: "Bardo", nivel: 6, bardo_escola_1: "Evocação", bardo_escola_2: "Evocação", bardo_escola_3: "Ilusão",
  magias_circulo_1: "Luz"
}, []).issues.some(issue => issue.message.includes("três escolas")), true);
assert.equal(T20.spellValidation({
  classe: "Clérigo", nivel: 1, magias_circulo_1: "Luz"
}, []).valid, true);
assert.equal(T20.spellValidation({
  classe: "Clérigo", nivel: 1, magias_circulo_1: "Bola de Fogo"
}, []).issues.some(issue => issue.message.includes("lista de magias")), true);
assert.equal(T20.spellValidation({
  classe: "Paladino", nivel: 1, magias_circulo_1: "Luz"
}, [{ name: "Orar", choice: "Luz" }]).valid, true);
assert.equal(T20.spellValidation({
  classe: "Paladino", nivel: 1, magias_circulo_1: "Bola de Fogo"
}, [{ name: "Orar", choice: "Luz" }]).issues.some(issue => issue.message.includes("lista de magias")), true);
assert.equal(T20.spellValidation({
  classe: "Mago", magias_caminho: "Bruxo", nivel: 1, magias_circulo_1: "Santuário"
}, []).issues.some(issue => issue.message.includes("lista de magias")), true);
assert.equal(T20.spellValidation({
  classe: "Mago", magias_caminho: "Feiticeiro", nivel: 3, magias_circulo_2: "Bola de Fogo"
}, []).issues.some(issue => issue.message.includes("círculo máximo")), true);
assert.equal(T20.spellValidation({
  classe: "Mago", magias_caminho: "Bruxo", nivel: 5, magias_circulo_2: "Bola de Fogo"
}, []).valid, true);
assert.equal(T20.spellValidation({
  classe: "Guerreiro", nivel: 1, magias_outra_fonte: "Sim",
  magias_lista_externa: "arcana", magias_circulo_maximo: "2", magias_circulo_1: "Luz"
}, []).valid, true);
assert.equal(T20.spellValidation({
  classe: "Guerreiro", nivel: 1, magias_outra_fonte: "Sim",
  magias_lista_externa: "arcana", magias_circulo_maximo: "1", magias_circulo_2: "Bola de Fogo"
}, []).issues.some(issue => issue.message.includes("círculo máximo")), true);
assert.equal(T20.spellValidation({
  classe: "Guerreiro", nivel: 1, magias_outra_fonte: "Sim",
  magias_lista_externa: "divina", magias_circulo_maximo: "2", magias_circulo_2: "Bola de Fogo"
}, []).issues.some(issue => issue.message.includes("lista de magias")), true);
assert.equal(T20.spellValidation({
  classe: "Guerreiro", nivel: 1, magias_circulo_1: "Magia Inexistente"
}, []).manual, true);
assert.equal(T20.spellChoiceIssues(["Luz"], {
  classe: "Paladino", nivel: 1
}, "Orar").length, 0);
assert.equal(T20.spellChoiceIssues(["Bola de Fogo"], {
  classe: "Paladino", nivel: 1
}, "Orar").some(issue => issue.severity === "invalid"), true);
assert.equal(T20.spellChoiceIssues(["Bênção", "Luz"], {
  classe: "Bardo", nivel: 6, bardoSchools: ["Encantamento", "Evocação", "Abjuração"]
}, "Aumentar Repertório").length, 0);
assert.equal(T20.spellChoiceIssues(["Bênção", "Luz"], {
  classe: "Bardo", nivel: 6, bardoSchools: ["Evocação", "Ilusão", "Abjuração"]
}, "Aumentar Repertório").some(issue => issue.severity === "invalid"), true);
assert.equal(T20.spellChoiceIssues(["Luz", "Sono"], {
  classe: "Bardo", nivel: 6, bardoSchools: ["Evocação", "Encantamento", "Abjuração"]
}, "Conhecimento Mágico").length, 0);
assert.equal(T20.spellChoiceIssues(["Luz", "Sono"], {
  classe: "Bardo", nivel: 6, bardoSchools: ["Evocação", "Ilusão", "Abjuração"]
}, "Conhecimento Mágico").some(issue => issue.severity === "invalid"), true);
assert.equal(T20.spellChoiceIssues(["Magia Inexistente"], {
  classe: "Mago", caminho: "Feiticeiro", nivel: 1
}, "Herança Feérica").some(issue => issue.severity === "manual"), true);
assert.equal(T20.spellChoiceIssues(["Sono"], {
  classe: "Mago", caminho: "Feiticeiro", nivel: 1
}, "Herança Feérica").length, 0);
assert.equal(T20.spellChoiceIssues(["Bola de Fogo"], {
  classe: "Mago", caminho: "Feiticeiro", nivel: 1
}, "Herança Feérica").some(issue => issue.severity === "invalid"), true);
assert.equal(T20.arcanistPath({ classe: "Mago" }), "Mago");
assert.equal(T20.arcanistPath({ classe: "Mago", magias_caminho: "Bruxo" }), "Bruxo");
assert.equal(T20.arcanistPath({ classe: "Bardo", magias_caminho: "Feiticeiro" }), "");
for (const [level, circle, wizardSpells, witchSpells, sorcererSpells] of [
  [1, 1, 4, 3, 3], [2, 1, 5, 4, 3], [3, 1, 6, 5, 4],
  [5, 2, 9, 7, 5], [9, 3, 14, 11, 7], [17, 5, 24, 19, 11]
]) {
  for (const [path, spells] of [["Mago", wizardSpells], ["Bruxo", witchSpells], ["Feiticeiro", sorcererSpells]]) {
    const progress = T20.arcanistProgress({ classe: "Mago", magias_caminho: path, nivel: level });
    assert.equal(progress.circle, circle);
    assert.equal(progress.baseSpells, spells);
  }
}
for (const [path, attribute, expected] of [["Mago", "int", 19], ["Bruxo", "int", 19], ["Feiticeiro", "car", 22]]) {
  const values = { classe: "Mago", magias_caminho: path, nivel: 3, int: 1, car: 4 };
  assert.equal(T20.applyClassEffects(values, Beast.calculate(values, data), []).pm_max, expected);
}
const draconicValues = { classe: "Mago", magias_caminho: "Feiticeiro", arcano_linhagem: "Dracônica", arcano_car_pv_inicial: "3", nivel: 3, con: 1 };
assert.equal(T20.applyArcanistEffects(draconicValues, Beast.calculate(draconicValues, data), []).pv_max, 18);
assert.equal(T20.applyArcanistEffects(draconicValues, Beast.calculate(draconicValues, data), ["Herança Superior"]).pv_max, 21);
const redHeritages = [
  { name: "Herança Aprimorada", tormentaHeranca: true },
  { name: "Herança Superior", tormentaHeranca: true },
  "Antenas", "Carapaça"
];
assert.equal(T20.tormentaNames(redHeritages).length, 4);
assert.equal(T20.tormentaPenalty(redHeritages), 1);
assert.equal(T20.applyArcanistEffects({ classe: "Mago", magias_caminho: "Feiticeiro", arcano_linhagem: "Rubra" },
  { pm_max: 20 }, redHeritages).pm_max, 36);
const progressionPowers = [
  "Antenas",
  { name: "Aumento de Atributo", choice: "Força", level: 2 },
  { name: "Treinamento em Perícia", choice: "Furtividade", level: 3 },
  { name: "Proficiência", choice: "Armas Marciais", level: 4 },
  { name: "Aumento de Atributo", choice: "Destreza", level: 5, source: "external" }
];
const beforeTrainingPower = T20.derivePowerHistory({
  classe: "Guerreiro", nivel: 5, arcano_linhagem: ""
}, { for: 1, des: 2, con: 0, int: 1, sab: 0, car: 0 }, ["luta"], progressionPowers, 3,
["Armas Simples"]);
assert.equal(beforeTrainingPower.attributes.for, 2);
assert.equal(beforeTrainingPower.attributes.car, -1);
assert.deepEqual(Array.from(beforeTrainingPower.trained), ["luta"]);
assert.deepEqual(Array.from(beforeTrainingPower.proficiencies), ["Armas Simples"]);
assert.equal(beforeTrainingPower.powerNames.includes("Treinamento em Perícia"), false);
const afterExternalPower = T20.derivePowerHistory({
  classe: "Guerreiro", nivel: 5, arcano_linhagem: ""
}, { for: 1, des: 2, con: 0, int: 1, sab: 0, car: 0 }, ["luta"], progressionPowers, 5,
["Armas Simples"]);
assert.equal(afterExternalPower.attributes.des, 3);
assert.equal(afterExternalPower.trained.includes("furtividade"), true);
assert.deepEqual(Array.from(afterExternalPower.proficiencies), ["Armas Simples", "Armas Marciais"]);
const progressionContext = {
  classe: "Guerreiro", nivel: 3, attributes: beforeTrainingPower.attributes,
  trained: beforeTrainingPower.trained.concat("cura"), proficiencies: beforeTrainingPower.proficiencies,
  patrono: "", powers: beforeTrainingPower.powerNames, features: [], spells: [], tormentaCount: 1
};
assert.equal(T20.powerChoiceStatus({
  name: "Foco em Perícia", requirements: "Força 2"
}, progressionContext, beforeTrainingPower.powers, "Cura").valid, true);
assert.equal(T20.powerChoiceStatus({
  name: "Foco em Perícia", requirements: "Força 2"
}, { ...progressionContext, trained: [] }, beforeTrainingPower.powers, "Cura").valid, false);
const redProgression = T20.derivePowerHistory({
  classe: "Mago", magias_caminho: "Feiticeiro", arcano_linhagem: "Rubra",
  arcano_perda_1: "for"
}, { for: 2, des: 1, con: 0, int: 1, sab: 0, car: 2 }, [], [
  { name: "Antenas", level: 2 },
  { name: "Carapaça", level: 4 },
  { name: "Herança Superior", level: 5, tormentaHeranca: true }
], 6, []);
assert.equal(redProgression.attributes.for, 1);
assert.equal(redProgression.attributes.car, 2);
const arcanistSpellStatus = T20.arcanistSpellStatus({
  classe: "Mago", magias_caminho: "Mago", nivel: 5,
  magias_circulo_1: "Luz\nSono", magias_circulo_2: "Voo"
});
assert.equal(arcanistSpellStatus.knownCount, 3);
assert.equal(arcanistSpellStatus.baseKnownCount, 3);
assert.equal(arcanistSpellStatus.missingNewCircle.length, 0);
const bonusSpellStatus = T20.arcanistSpellStatus({
  classe: "Mago", magias_caminho: "Feiticeiro", nivel: 1, magias_circulo_1: "Luz\nSono"
}, ["Voo", "Voo"]);
assert.equal(bonusSpellStatus.baseKnownCount, 2);
assert.equal(bonusSpellStatus.knownCount, 3);
assert.equal(bonusSpellStatus.duplicateCount, 1);
assert.deepEqual(Array.from(T20.arcanistSpellStatus({
  classe: "Mago", magias_caminho: "Mago", nivel: 5,
  magias_circulo_1: "Luz\nLuz", magias_circulo_3: "Voo"
}).unavailableCircles), [3]);
assert.equal(T20.arcanistSpellStatus({
  classe: "Mago", magias_caminho: "Mago", nivel: 5,
  magias_circulo_1: "Luz\nLuz"
}).duplicateCount, 1);
assert.deepEqual(Array.from(T20.knownSpells({ magias: "Luz (nota)", magias_circulo_1: "Sono\nNévoa", magias_circulo_3: "Voo" })), ["Luz", "Sono", "Névoa", "Voo"]);
assert.deepEqual(Array.from(T20.knownSpells({
  magias: "Luz, Névoa",
  magias_circulo_1: "Sono — efeito, duração; alcance\nNévoa – área, duração"
})), ["Luz", "Névoa", "Sono", "Névoa"]);
assert.equal(T20.classPowerSlots("Bárbaro", 1), 0);
const emptyAttributes = { for: "0", des: "0", con: "0", int: "0", sab: "0", car: "0" };
assert.equal(T20.attributePoints(emptyAttributes).remaining, 10);
assert.equal(T20.attributePoints({ ...emptyAttributes, for: "-1", des: "3", con: "4" }).spent, 10);
assert.equal(T20.attributePoints({ ...emptyAttributes, for: "-1" }).remaining, 11);
assert.equal(T20.attributePoints({ ...emptyAttributes, for: "" }).valid, false);
assert.equal(T20.attributePoints({ ...emptyAttributes, for: "5" }).valid, false);
assert.equal(T20.attributePoints({ ...emptyAttributes, for: "1.5" }).valid, false);
const allocated = { ...emptyAttributes, for: "4", des: "2", con: "1" };
assert.equal(T20.attributePoints(allocated).remaining, 0);
assert.equal(T20.canAdjustAttribute(allocated, "con", 1), false);
assert.equal(T20.canAdjustAttribute(allocated, "for", 1), false);
assert.equal(T20.canAdjustAttribute(allocated, "for", -1), true);
assert.equal(T20.canAdjustAttribute({ ...emptyAttributes, for: "-1" }, "for", -1), false);
assert.equal(T20.canAdjustAttribute({ ...emptyAttributes, for: "4", des: "4" }, "for", -1), true);
assert.equal(T20.canAdjustAttribute({ ...emptyAttributes, for: "4", des: "4" }, "con", 1), false);
assert.equal(T20.canAdjustAttribute({ ...emptyAttributes, for: "5" }, "for", -1), false);
assert.equal(T20.classPowerSlots("Bárbaro", 5), 4);
assert.equal(T20.classPowerSlots("Guerreiro", 1), 0);
assert.equal(T20.classPowerSlots("Guerreiro", 20), 19);
assert.ok(T20.classFeatures("Mago", 1).some(feature => feature.includes("Magias (até 1º círculo)")));
assert.ok(T20.classFeatures("Ladino", 3).includes("2º — Evasão"));
assert.ok(!T20.classFeatures("Ladino", 3).includes("4º — Esquiva Sobrenatural"));
for (const [level, bonus] of [[3, 1], [8, 1], [9, 2], [15, 3]]) {
  const values = { classe: "Bárbaro", nivel: level };
  const base = Beast.calculate(values, data);
  const result = T20.applyClassEffects(values, base, []);
  assert.equal(result.percepcao_total, base.percepcao_total + bonus);
  assert.equal(result.reflexos_total, base.reflexos_total + bonus);
}
assert.ok(T20.classFeatures("Guerreiro", 5).some(feature => feature.includes("até +8")));
assert.ok(T20.classFeatures("Ladino", 9).some(feature => feature.includes("+5d6")));
assert.ok(T20.classFeatures("Paladino", 6).some(feature => feature.includes("2d8+2")));
assert.ok(T20.classFeatures("Bárbaro", 8).some(feature => feature.includes("redução de dano 4")));
assert.ok(T20.classFeatures("Bárbaro", 20).some(feature => feature.includes("redução de dano 10")));
assert.ok(T20.classFeatures("Bárbaro", 20).some(feature => feature.includes("até +10 em ataque")));
for (const [level, circle] of [[1, 1], [5, 1], [6, 2], [9, 2], [10, 3], [14, 4], [20, 4]]) {
  assert.ok(T20.classFeatures("Bardo", level).some(feature => feature.includes("até " + circle + "º círculo")));
}
for (const [classe, attribute, value, perLevel] of [
  ["Bardo", "car", 3, 4], ["Paladino", "car", 2, 3],
  ["Clérigo", "sab", 4, 5], ["Mago", "int", 5, 6]
]) {
  const values = { classe, nivel: 3, [attribute]: value };
  const actual = T20.applyClassEffects(values, Beast.calculate(values, data), []);
  assert.equal(actual.pm_max, 3 * perLevel + value);
}
const bard = { classe: "Bardo", nivel: 5, car: 2, bardo_inspiracao: "2" };
const bardBase = Beast.calculate(bard, data);
const bardInspired = T20.applyClassEffects(bard, bardBase, []);
assert.equal(bardInspired.atuacao_total, bardBase.atuacao_total + 2);
assert.equal(bardInspired.fortitude_total, bardBase.fortitude_total + 2);
assert.equal(T20.applyClassEffects({ ...bard, nivel: 4, bardo_inspiracao: "2" }, Beast.calculate({ ...bard, nivel: 4 }, data), []).atuacao_total,
  Beast.calculate({ ...bard, nivel: 4 }, data).atuacao_total);
assert.equal(T20.applyClassEffects({ ...bard, bardo_inspiracao: "0" }, bardBase, []).atuacao_total, bardBase.atuacao_total);
const paladin = { classe: "Paladino", nivel: 3, car: 2, aura_sagrada: "Sim" };
const paladinBase = Beast.calculate(paladin, data);
const paladinWithAura = T20.applyClassEffects(paladin, paladinBase, [
  "Virtude Paladinesca: Caridade", "Virtude Paladinesca: Compaixão", "Virtude Paladinesca: Compaixão"
]);
assert.equal(paladinWithAura.pm_max, paladinBase.pm_max + 2 + 3);
for (const skill of ["fortitude", "reflexos", "vontade"]) {
  assert.equal(paladinWithAura[skill + "_total"], paladinBase[skill + "_total"] + 2);
}
const lowPaladin = { ...paladin, nivel: 2 };
assert.equal(T20.applyClassEffects(lowPaladin, Beast.calculate(lowPaladin, data), []).vontade_total,
  Beast.calculate(lowPaladin, data).vontade_total);
const skinValues = { classe: "Bárbaro", nivel: 8, tipo_armadura: "leve" };
const skinBase = Beast.calculate(skinValues, data);
assert.equal(T20.applyClassEffects(skinValues, skinBase, ["Pele de Ferro"]).defesa, skinBase.defesa + 4);
assert.equal(T20.applyClassEffects(skinValues, skinBase, ["Pele de Ferro", "Pele de Aço"]).defesa, skinBase.defesa + 8);
assert.equal(T20.applyClassEffects({ ...skinValues, tipo_armadura: "pesada" }, skinBase, ["Pele de Ferro"]).defesa, skinBase.defesa);
assert.equal(T20.applyClassEffects({ ...skinValues, tipo_armadura: "" }, skinBase, ["Pele de Ferro"]).defesa, skinBase.defesa);
assert.equal(t20Context.T20_DATA.classes.Mago.freeSkills, 2);
const totemValues = { classe: "Bárbaro", nivel: 4, sab: 2, deslocamento: 9 };
const totemBase = Beast.calculate(totemValues, data);
const totemEffects = T20.applyClassEffects(totemValues, totemBase, ["Totem Espiritual", "Fúria da Savana"]);
assert.equal(totemEffects.pm_max, totemBase.pm_max + 2);
assert.equal(totemEffects.desloc_total, 12);
const burdenedValues = { ...totemValues, deslocamento: 0, item_1_quantidade: 1, item_1_peso: 11 };
assert.equal(T20.applyClassEffects(burdenedValues, Beast.calculate(burdenedValues, data), ["Fúria da Savana"]).desloc_total, 0);
const magicValues = { classe: "Mago", nivel: 6, int: 2 };
const magicBase = Beast.calculate(magicValues, data);
assert.equal(T20.applyClassEffects(magicValues, magicBase, ["Poder Mágico"]).pm_max, magicBase.pm_max + 2 + 6);
const fighterValues = { classe: "Guerreiro", nivel: 5, con: 1 };
const fighterBase = Beast.calculate(fighterValues, data);
const fighterVitality = T20.applyClassEffects(fighterValues, fighterBase, ["Vitalidade"]);
assert.equal(fighterVitality.pv_max, fighterBase.pv_max + 5);
assert.equal(fighterVitality.fortitude_total, fighterBase.fortitude_total + 2);
assert.equal(T20.applyClassEffects(fighterValues, fighterBase, []).pv_max, fighterBase.pv_max);
const combatEffects = T20.applyClassEffects(fighterValues, fighterBase, ["Esquiva", "Saque Rápido"]);
assert.equal(combatEffects.defesa, fighterBase.defesa + 2);
assert.equal(combatEffects.reflexos_total, fighterBase.reflexos_total + 2);
assert.equal(combatEffects.iniciativa_total, fighterBase.iniciativa_total + 2);
const rogueValues = { classe: "Ladino", nivel: 3, int: 2, des: 1 };
const rogueBase = Beast.calculate(rogueValues, data);
const rogueEffects = T20.applyClassEffects(rogueValues, rogueBase, ["Mente Criminosa", "Sombra"]);
assert.equal(rogueEffects.ladinagem_total, rogueBase.ladinagem_total + 2);
assert.equal(rogueEffects.furtividade_total, rogueBase.furtividade_total + 4);
assert.equal(T20.applyClassEffects(rogueValues, rogueBase, ["Gatuno"]).atletismo_total, rogueBase.atletismo_total + 2);
const escapeValues = { ...rogueValues, deslocamento: 9, fuga_formidavel: "Sim" };
const escapeBase = Beast.calculate(escapeValues, data);
const escapeActive = T20.applyClassEffects(escapeValues, escapeBase, ["Fuga Formidável"]);
assert.equal(escapeActive.acrobacia_total, escapeBase.acrobacia_total + 5);
assert.equal(escapeActive.atletismo_total, escapeBase.atletismo_total + 5);
assert.equal(escapeActive.desloc_total, 12);
assert.equal(T20.applyClassEffects({ ...escapeValues, fuga_formidavel: "Não" }, escapeBase, ["Fuga Formidável"]).desloc_total, 9);
assert.equal(T20.applyClassEffects(escapeValues, escapeBase, []).acrobacia_total, escapeBase.acrobacia_total);
const escapeLoaded = { ...escapeValues, deslocamento: 0, item_1_quantidade: 1, item_1_peso: 11 };
assert.equal(T20.applyClassEffects(escapeLoaded, Beast.calculate(escapeLoaded, data), ["Fuga Formidável"]).desloc_total, 0);

const barbarianTraining = { classe: "Bárbaro", int: "2", raca: "" };
for (const skill of ["adestramento", "atletismo", "cavalgar", "iniciativa", "intimidacao", "oficio"]) {
  barbarianTraining[skill + "_treino"] = true;
}
assert.equal(T20.trainingPlan(barbarianTraining).valid, true);
barbarianTraining.percepcao_treino = true;
assert.equal(T20.trainingPlan(barbarianTraining).valid, false);
const mixedTraining = {
  classe: "Bárbaro", int: "2", raca: "",
  adestramento_treino: true, atletismo_treino: true, cavalgar_treino: true, iniciativa_treino: true,
  cura_treino: true, diplomacia_treino: true
};
assert.equal(T20.trainingPlan(mixedTraining).valid, true);
mixedTraining.furtividade_treino = true;
assert.equal(T20.trainingPlan(mixedTraining).valid, false);
assert.equal(T20.trainingPlan(mixedTraining).validManual, false);
assert.equal(T20.trainingPlan(mixedTraining).selected.includes("cura"), false);
assert.equal(T20.trainingPlan(mixedTraining).selected.includes("fortitude"), true);
assert.equal(T20.trainingPlan({ int: 3, cura_treino: true }).selected.includes("cura"), false);
assert.equal(T20.trainingPlan({ classe: "Bárbaro", int: 0, cura_treino: true }).selected.includes("cura"), false);
assert.equal(T20.trainingPlan({ classe: "Bárbaro", int: 1, cura_treino: true }).selected.includes("cura"), true);
assert.equal(T20.trainingPlan({ classe: "Clérigo", int: 0, intimidacao_treino: true }).selected.includes("intimidacao"), false);
assert.equal(T20.trainingPlan({ classe: "Clérigo", int: 1, intimidacao_treino: true }).selected.includes("intimidacao"), true);
const originTraining = {
  classe: "Bardo", int: "0", raca: "", origem: "Acólito",
  origem_beneficio_1: "pericia:cura", origem_beneficio_2: "pericia:vontade"
};
assert.equal(T20.trainingPlan(originTraining).valid, true);
assert.deepEqual(Array.from(T20.trainingPlan(originTraining).origin.skills), ["cura", "vontade"]);
originTraining.origem_beneficio_2 = "poder:Medicina";
assert.equal(T20.trainingPlan(originTraining).valid, true);
assert.deepEqual(Array.from(T20.trainingPlan(originTraining).origin.powers), ["Medicina"]);
originTraining.origem_beneficio_1 = "poder:Membro da Igreja";
assert.equal(T20.trainingPlan(originTraining).valid, true);
assert.equal(T20.trainingPlan(originTraining).origin.skills.length, 0);
assert.equal(T20.trainingPlan(originTraining).origin.powers.length, 2);
originTraining.origem_beneficio_1 = "poder:Medicina";
assert.equal(T20.trainingPlan(originTraining).valid, false);
originTraining.origem_beneficio_1 = "pericia:religiao";
assert.equal(T20.trainingPlan({ ...originTraining, classe: "Clérigo" }).valid, false);
assert.equal(T20.trainingPlan({ ...originTraining, classe: "Clérigo" }).origin.skills.includes("religiao"), false);
assert.equal(T20.trainingPlan({ ...originTraining, classe: "Clérigo", origem_beneficio_1: "pericia:cura" }).origin.skills.includes("cura"), true);
const warriorOrigin = {
  classe: "Guerreiro", classe_pericia_escolha_1: "luta", origem: "Soldado",
  origem_beneficio_1: "pericia:luta", origem_beneficio_2: "pericia:guerra"
};
assert.equal(T20.trainingPlan(warriorOrigin).origin.skills.includes("luta"), false);
assert.equal(T20.trainingPlan({ ...warriorOrigin, classe_pericia_escolha_1: "pontaria" }).origin.skills.includes("luta"), true);
originTraining.origem_beneficio_1 = "pericia:pontaria";
assert.equal(T20.trainingPlan(originTraining).valid, false);
const amnesic = { classe: "Bárbaro", origem: "Amnésico", origem_beneficio_1: "pericia:cura", origem_poder_escolhido: "Sortudo" };
const amnesicPlan = T20.trainingPlan(amnesic);
assert.equal(amnesicPlan.valid, true);
assert.deepEqual(Array.from(amnesicPlan.origin.powers), ["Lembranças Graduais", "Sortudo"]);
assert.equal(T20.trainingPlan({ ...amnesic, origem_poder_escolhido: "" }).valid, false);
const wildcard = { classe: "Bárbaro", origem: "Capanga", origem_beneficio_1: "pericia:intimidacao", origem_beneficio_2: "poder:Poder de combate (escolha)" };
assert.equal(T20.trainingPlan(wildcard).valid, false);
assert.equal(T20.trainingPlan({ ...wildcard, origem_poder_escolhido: "Esquiva" }).valid, true);
const originCraft = { classe: "Bardo", origem: "Assistente de Laboratório", origem_beneficio_1: "pericia:oficio", origem_beneficio_2: "pericia:misticismo" };
const craftSeparate = T20.trainingPlan({ ...originCraft, oficio_nome: "ferreiro" });
assert.equal(craftSeparate.selected.includes("oficio:alquimista"), true);
assert.equal(craftSeparate.selected.includes("oficio"), false);
const craftMatching = T20.trainingPlan({ ...originCraft, oficio_nome: "alquimista" });
assert.equal(craftMatching.fixed.includes("oficio"), true);
assert.equal(craftMatching.limit, craftSeparate.limit);
assert.equal(T20.trainingPlan({ ...originCraft, oficio_nome: "alquimista" }, ["oficio:alquimista"]).limit, craftMatching.limit);
assert.equal(T20.trainingPlan({ ...originCraft, origem: "Artesão", origem_beneficio_2: "poder:Sortudo" }).valid, false);
assert.equal(T20.trainingPlan({ ...originCraft, origem: "Artesão", origem_beneficio_2: "poder:Sortudo", oficio_nome: "ferreiro" }).selected.includes("oficio"), true);
assert.ok(t20Context.T20_DATA.originPowers["Herói Camponês"].includes("Coração Heroico"));

const fighterPower = t20Context.T20_DATA.classPowers.Guerreiro.find(power => power.name === "Mestre em Arma");
const warriorContext = { classe: "Guerreiro", nivel: 11, attributes: {}, trained: [], proficiencies: [], patrono: "", powers: [], features: [] };
const destiny = t20Context.T20_DATA.generalDestiny.find(power => power.name === "Ao Sabor do Destino");
assert.equal(T20.prerequisiteStatus(destiny, { ...warriorContext, nivel: 5 }).valid, false);
assert.equal(T20.prerequisiteStatus(destiny, { ...warriorContext, nivel: 6 }).valid, true);
assert.equal(T20.powerChoiceStatus({ name: "Sortudo", requirements: "" }, warriorContext, ["sortudo"]).valid, false);
assert.equal(T20.powerChoiceStatus({ name: "Sortudo", requirements: "" }, warriorContext, []).valid, true);
const weaponSpecialty = { name: "Especialização em Arma", requirements: "" };
assert.equal(T20.powerChoiceStatus(weaponSpecialty, warriorContext, [], "").valid, false);
assert.equal(T20.powerChoiceStatus(weaponSpecialty, warriorContext, [{ name: weaponSpecialty.name, choice: "Espada longa" }], "espada longa").valid, false);
assert.equal(T20.powerChoiceStatus(weaponSpecialty, warriorContext, [{ name: weaponSpecialty.name, choice: "Espada longa" }], "Machado de batalha").valid, true);
assert.equal(T20.powerChoiceStatus(weaponSpecialty, warriorContext, [], "Arma inventada").valid, false);
const personalStrike = { name: "Golpe Pessoal", requirements: "5º nível de guerreiro" };
const simpleStrike = { arma: "Espada longa", brutal: "1", letal: "2", lento: "1" };
assert.equal(T20.strikeStatus(simpleStrike).cost, 3);
assert.equal(T20.strikeStatus({ arma: "Adaga", lento: "1" }).cost, 1);
assert.equal(T20.strikeStatus({ arma: "Adaga", elemental_fogo: "2", letal: "3" }).valid, false);
assert.equal(T20.strikeStatus({ arma: "Espada longa", ricocheteante: "1" }).valid, false);
assert.equal(T20.strikeStatus({ arma: "Adaga", ricocheteante: "1" }).valid, true);
assert.equal(T20.strikeStatus({ arma: "Adaga", conjurador: "1" }).valid, false);
assert.equal(T20.powerChoiceStatus(personalStrike, { ...warriorContext, nivel: 4, personalStrike: simpleStrike }, [], "Golpe").valid, false);
assert.equal(T20.powerChoiceStatus(personalStrike, { ...warriorContext, nivel: 5, personalStrike: simpleStrike }, [], "Golpe").valid, true);
const earlierStrike = { name: "Golpe Pessoal", choice: "Outro nome", strikeSignature: T20.strikeStatus(simpleStrike).signature };
assert.equal(T20.powerChoiceStatus(personalStrike, { ...warriorContext, nivel: 5, personalStrike: simpleStrike }, [earlierStrike], "Golpe").valid, false);
assert.equal(T20.powerChoiceStatus(personalStrike, { ...warriorContext, nivel: 5, personalStrike: { arma: "Adaga", brutal: "1" } }, [earlierStrike], "Golpe").valid, true);
const weaponMaster = { name: "Mestre em Arma", requirements: "12º nível de guerreiro" };
const specialization = { name: "Especialização em Arma", choice: "Espada longa" };
assert.equal(T20.powerChoiceStatus(weaponMaster, { ...warriorContext, nivel: 12 }, [specialization], "Espada longa").valid, true);
assert.equal(T20.powerChoiceStatus(weaponMaster, { ...warriorContext, nivel: 12 }, [specialization], "Adaga").valid, false);
assert.equal(T20.powerChoiceStatus(weaponMaster, { ...warriorContext, nivel: 11 }, [specialization], "Espada longa").valid, false);
const attributePower = { name: "Aumento de Atributo" };
const attributeAtLevelTwo = { name: "Aumento de Atributo", choice: "Força", level: 2 };
assert.equal(T20.powerChoiceStatus(attributePower, { ...warriorContext, nivel: 4 }, [attributeAtLevelTwo], "FOR").valid, false);
assert.equal(T20.powerChoiceStatus(attributePower, { ...warriorContext, nivel: 5 }, [attributeAtLevelTwo], "FOR").valid, true);
assert.equal(T20.powerChoiceStatus(attributePower, { ...warriorContext, nivel: 3 }, [attributeAtLevelTwo], "Inteligência").valid, true);
assert.equal(T20.powerChoiceStatus(attributePower, { ...warriorContext, nivel: 3 }, [], "Sorte").valid, false);
assert.equal(T20.prerequisiteStatus({ requirements: "Força 2, Inteligência 1" }, {
  ...warriorContext, attributes: { for: 2, int: 1 }
}).valid, true);
const weaponFocus = { name: "Foco em Arma", requirements: "Proficiência com a arma" };
assert.equal(T20.powerChoiceStatus(weaponFocus, { ...warriorContext, proficiencies: [] }, [], "Adaga").valid, true);
assert.equal(T20.powerChoiceStatus(weaponFocus, { ...warriorContext, proficiencies: [] }, [], "Espada longa").valid, false);
assert.equal(T20.powerChoiceStatus(weaponFocus, { ...warriorContext, proficiencies: ["Armas Marciais"] }, [], "Espada longa").valid, true);
assert.equal(T20.powerChoiceStatus(weaponFocus, { ...warriorContext, proficiencies: ["Armas Marciais"] }, [], "Katana").valid, true);
assert.equal(T20.powerChoiceStatus(weaponFocus, { ...warriorContext, proficiencies: ["Armas Marciais"] }, [], "Machado anão").valid, false);
const proficiencyPower = { name: "Proficiência", requirements: "" };
assert.equal(T20.powerChoiceStatus(proficiencyPower, warriorContext, [], "machado").valid, false);
assert.equal(T20.powerChoiceStatus(proficiencyPower, warriorContext, [], "armas exóticas").valid, false);
assert.equal(T20.powerChoiceStatus(proficiencyPower, { ...warriorContext, proficiencies: ["Armas Marciais"] }, [], "armas exóticas").valid, true);
assert.equal(T20.powerChoiceStatus(proficiencyPower, { ...warriorContext, proficiencies: ["Escudos"] }, [], "escudos").valid, false);
const focusSkill = { name: "Foco em Perícia", requirements: "" };
assert.equal(T20.powerChoiceStatus(focusSkill, { ...warriorContext, trained: ["cura"] }, [], "Cura").valid, true);
assert.equal(T20.powerChoiceStatus(focusSkill, { ...warriorContext, trained: ["luta"] }, [], "Luta").valid, false);
assert.equal(T20.powerChoiceStatus(focusSkill, warriorContext, [], "Cura").valid, false);
assert.equal(T20.powerChoiceStatus(focusSkill, { ...warriorContext, trained: ["oficio"] }, [], "Ofício").valid, false);
assert.equal(T20.skillId("Ofício (Alquimista)"), "oficio:alquimista");
assert.equal(T20.powerChoiceStatus(focusSkill, { ...warriorContext, trained: ["oficio:alquimista"] }, [], "Ofício (Alquimista)").valid, true);
assert.equal(T20.powerChoiceStatus(focusSkill, { ...warriorContext, trained: ["oficio:ferreiro"] }, [], "Ofício (Alquimista)").valid, false);
const trainSkill = { name: "Treinamento em Perícia" };
assert.equal(T20.powerChoiceStatus(trainSkill, { ...warriorContext, trained: ["oficio:ferreiro"] }, [], "Ofício (Alquimista)").valid, true);
assert.equal(T20.powerChoiceStatus(trainSkill, { ...warriorContext, trained: ["oficio:alquimista"] }, [], "Ofício (Alquimista)").valid, false);
const focusSpell = { name: "Foco em Magia", requirements: "Magias" };
assert.equal(T20.powerChoiceStatus(focusSpell, { ...warriorContext, features: ["Magias"], spells: ["Luz"] }, [], "Luz").valid, true);
assert.equal(T20.powerChoiceStatus(focusSpell, { ...warriorContext, features: ["Magias"], spells: [] }, [], "Luz").valid, false);
assert.equal(T20.powerChoiceStatus(focusSpell, {
  ...warriorContext, features: ["Magias"], spells: ["Luz"], knownSpellsAtLevel: []
}, [], "Luz").valid, false);
const magicKnowledge = { name: "Conhecimento Mágico", requirements: "" };
const magicHistory = { ...warriorContext, spells: ["Bênção"], spellChoiceConfirmed: true };
assert.equal(T20.powerChoiceStatus(magicKnowledge, magicHistory, [], "Luz; Névoa").valid, true);
assert.equal(T20.powerChoiceStatus(magicKnowledge, magicHistory, [], "Luz; luz").valid, false);
assert.equal(T20.powerChoiceStatus(magicKnowledge, magicHistory, [], "Bênção; Luz").valid, false);
assert.equal(T20.powerChoiceStatus(magicKnowledge, { ...magicHistory, spellChoiceConfirmed: false }, [], "Luz; Névoa").valid, false);
assert.equal(T20.powerChoiceStatus(magicKnowledge, magicHistory, [{ name: "Conhecimento Mágico", choice: "Luz; Névoa" }], "Escuridão; Cura").valid, true);
assert.equal(T20.powerChoiceStatus(magicKnowledge, magicHistory, [{ name: "Conhecimento Mágico", choice: "Luz; Névoa" }], "Escuridão; luz").valid, false);
const prayer = { name: "Orar", requirements: "" };
const prayerContext = { ...warriorContext, classe: "Paladino", nivel: 1, spells: [], spellChoiceConfirmed: true };
assert.equal(T20.powerChoiceStatus(prayer, prayerContext, [], "Luz").valid, true);
assert.equal(T20.powerChoiceStatus(prayer, prayerContext, [], "Bola de Fogo").valid, false);
assert.equal(T20.powerChoiceStatus(prayer, { ...prayerContext, spells: ["Luz"] }, [], "Luz").valid, false);
const schoolSpecialist = { name: "Especialista em Escola", choice: "Abjuração" };
const schoolMaster = { name: "Mestre em Escola", requirements: "Especialista em Escola, 8º nível de arcanista" };
const arcanistSchoolContext = { ...warriorContext, classe: "Mago", nivel: 8, caminho: "Mago", powers: ["Especialista em Escola"] };
assert.equal(T20.powerChoiceStatus(schoolMaster, arcanistSchoolContext, [schoolSpecialist], "Abjuração").valid, true);
assert.equal(T20.powerChoiceStatus(schoolMaster, arcanistSchoolContext, [schoolSpecialist], "Evocação").valid, false);
const wings = t20Context.T20_DATA.generalTormenta.find(power => power.name === "Asas Insetoides");
assert.equal(T20.powerChoiceStatus(wings, { ...warriorContext, tormentaCount: 3 }, []).valid, false);
assert.equal(T20.powerChoiceStatus(wings, { ...warriorContext, tormentaCount: 4 }, []).valid, true);
const swarm = t20Context.T20_DATA.generalTormenta.find(power => power.name === "Legião Aberrante");
assert.equal(T20.powerChoiceStatus(swarm, { ...warriorContext, tormentaCount: 3, powers: [] }, []).valid, false);
assert.equal(T20.powerChoiceStatus(swarm, { ...warriorContext, tormentaCount: 3, powers: ["Anatomia Insana"] }, []).valid, true);
for (const [powers, penalty] of [
  [[], 0], [["Antenas"], 1], [["Antenas", "Carapaça"], 1],
  [["Antenas", "Carapaça", "Mãos Membranosas"], 2],
  [["Antenas", "Carapaça", "Mãos Membranosas", "Olhos Vermelhos"], 2],
  [["Antenas", "antenas"], 1]
]) assert.equal(T20.tormentaPenalty(powers), penalty);
const tormentaValues = { classe: "Bardo", nivel: 3, car: 3, empunhadura_rubra: "Sim" };
const tormentaPowers = ["Antenas", "Carapaça", "Empunhadura Rubra"];
const tormentaBase = Beast.calculate({ ...tormentaValues, car: 1 }, data);
const tormentaEffect = T20.applyTormentaEffects(tormentaValues, T20.applyClassEffects(tormentaValues, tormentaBase, []), tormentaPowers);
assert.equal(tormentaEffect.car_total, 1);
assert.equal(tormentaEffect.diplomacia_total, tormentaBase.diplomacia_total);
assert.equal(tormentaEffect.pm_max, 13);
assert.equal(tormentaEffect.defesa, tormentaBase.defesa + 2);
assert.equal(tormentaEffect.percepcao_total, tormentaBase.percepcao_total + 2);
assert.equal(tormentaEffect.luta_total, tormentaBase.luta_total + 2);
assert.equal(T20.applyTormentaEffects({ ...tormentaValues, empunhadura_rubra: "Não" }, tormentaBase, tormentaPowers).luta_total, tormentaBase.luta_total);
assert.equal(T20.tormentaSummary(["Pele Corrompida", "Antenas", "Carapaça"]).some(s => s.includes("redução 4")), true);
const external = T20.externalPowerPlan("1 | Antenas\n3 | Esquiva\n2 | Foco em Perícia | Cura", 3, "Guerreiro", "Aureon", data);
assert.deepEqual(Array.from(external.entries, e => e.name), ["Antenas", "Foco em Perícia", "Esquiva"]);
assert.equal(external.reasons.length, 0);
assert.equal(T20.externalPowerPlan("4 | Antenas\n1 | Poder inventado\n1 | Foco em Perícia", 3, "Guerreiro", "Aureon", data).reasons.length, 3);
assert.equal(T20.externalPowerPlan("1 | Fúria Divina", 1, "Guerreiro", "Aureon", data).reasons.length, 1);
assert.equal(T20.externalPowerPlan("2 | Treinamento em Perícia | Magia", 3, "Guerreiro", "Aureon", data).reasons.length, 1);
assert.equal(T20.externalPowerPlan("5 | Mestre em Arma | Espada longa", 12, "Guerreiro", "Aureon", data).reasons.length, 1);
assert.equal(T20.externalPowerPlan("12 | Mestre em Arma | Espada longa", 12, "Guerreiro", "Aureon", data).reasons.length, 0);
assert.equal(T20.externalPowerPlan("2 | Conhecimento Mágico | Luz; Névoa", 3, "Mago", "Aureon", data).entries.length, 1);
assert.equal(T20.externalPowerPlan("2 | Conhecimento Mágico | Luz; Luz", 3, "Mago", "Aureon", data).reasons.length, 1);
assert.equal(T20.externalPowerPlan("1 | Foco Vital", 1, "Mago", "Aureon", data, "Bruxo").entries.length, 1);
assert.equal(T20.externalPowerPlan("1 | Foco Vital", 1, "Mago", "Aureon", data, "Mago").reasons.length, 1);
assert.equal(T20.externalPowerPlan("1 | Linhagem Dracônica", 1, "Mago", "Aureon", data, "Feiticeiro").reasons.length, 1);
assert.equal(T20.externalPowerPlan("1 | Escriba Arcano", 1, "Mago", "Aureon", data, "Bruxo").reasons.length, 1);
const bonusTraining = T20.trainingPlan({ classe: "Guerreiro", int: 0 }, ["cura"]);
assert.equal(bonusTraining.fixed.includes("cura"), true);
assert.equal(bonusTraining.limit, T20.trainingPlan({ classe: "Guerreiro", int: 0 }).limit + 1);
assert.equal(T20.trainingPlan({ classe: "Guerreiro", int: 0 }, ["cura", "cura"]).fixed.filter(s => s === "cura").length, 1);
const craftPlan = T20.trainingPlan({ classe: "Guerreiro", int: 0, oficio_nome: "Ferreiro" }, ["oficio:ferreiro", "oficio:alquimista"]);
assert.equal(craftPlan.fixed.includes("oficio"), true);
assert.equal(craftPlan.selected.includes("oficio:alquimista"), true);
assert.equal(craftPlan.limit, T20.trainingPlan({ classe: "Guerreiro", int: 0 }).limit + 2);
const throwPower = t20Context.T20_DATA.generalCombat.find(power => power.name === "Arremesso Potente");
assert.equal(T20.prerequisiteStatus(throwPower, { ...warriorContext, attributes: { for: 1 } }).valid, false);
assert.equal(T20.prerequisiteStatus(throwPower, { ...warriorContext, attributes: { for: 1 }, powers: ["Estilo de Arremesso"] }).valid, true);
assert.ok(T20.prerequisiteStatus(fighterPower, warriorContext).missing.includes("12º nível de Guerreiro"));
warriorContext.nivel = 12;
assert.equal(T20.prerequisiteStatus(fighterPower, warriorContext).valid, true);
const reflexPower = t20Context.T20_DATA.classPowers.Guerreiro.find(power => power.name === "Ataque Reflexo");
assert.equal(T20.prerequisiteStatus(reflexPower, { ...warriorContext, attributes: { des: 1 } }).valid, true);
assert.equal(T20.prerequisiteStatus(reflexPower, { ...warriorContext, attributes: { des: 0 } }).valid, false);
const ironSkinPower = t20Context.T20_DATA.classPowers.Bárbaro.find(power => power.name === "Pele de Aço");
const barbarianContext = { classe: "Bárbaro", nivel: 8, attributes: {}, trained: [], proficiencies: [], patrono: "", powers: ["Pele de Ferro"], features: [] };
assert.equal(T20.prerequisiteStatus(ironSkinPower, barbarianContext).valid, true);
barbarianContext.powers = [];
assert.ok(T20.prerequisiteStatus(ironSkinPower, barbarianContext).unsupported.includes("Pele de Ferro"));
const skillPower = t20Context.T20_DATA.classPowers.Ladino.find(power => power.name === "Mão na Boca");
const rogueContext = { classe: "Ladino", nivel: 2, attributes: {}, trained: [], proficiencies: [], patrono: "", powers: [], features: [] };
const escapePower = t20Context.T20_DATA.classPowers.Ladino.find(power => power.name === "Fuga Formidável");
assert.equal(T20.prerequisiteStatus(escapePower, { ...rogueContext, attributes: { int: 0 } }).valid, false);
assert.equal(T20.prerequisiteStatus(escapePower, { ...rogueContext, attributes: { int: 1 } }).valid, true);
assert.equal(T20.prerequisiteStatus(skillPower, rogueContext).valid, false);
rogueContext.trained = ["luta"];
assert.equal(T20.prerequisiteStatus(skillPower, rogueContext).valid, true);
assert.equal(T20.prerequisiteStatus({ name: "Teste", requirements: "Proficiência com Armaduras Leves e Armas Simples" }, {
  ...warriorContext, proficiencies: ["Armaduras Leves", "Armas Simples"]
}).valid, true);
const channelPower = t20Context.T20_DATA.classPowers["Clérigo"].find(power => /Canalizar Energia/.test(power.requirements));
assert.ok(channelPower);
assert.equal(T20.prerequisiteStatus(channelPower, {
  classe: "Clérigo", nivel: 20, attributes: {}, trained: [], proficiencies: [], patrono: "Aureon", powers: [],
  features: []
}).valid, false);
const spellPower = t20Context.T20_DATA.classPowers.Mago.find(power => power.requirements === "Dissipar Magia");
assert.ok(spellPower);
assert.equal(T20.prerequisiteStatus(spellPower, {
  classe: "Mago", nivel: 20, attributes: {}, trained: [], proficiencies: [], patrono: "", powers: ["Dissipar Magia"], features: []
}).valid, true);
assert.equal(T20.prerequisiteStatus({ name: "Teste", requirements: "requisito incomum" }, warriorContext).valid, false);
const witchOnlyPower = t20Context.T20_DATA.classPowers.Mago.find(power => power.name === "Foco Vital");
assert.equal(T20.prerequisiteStatus(witchOnlyPower, {
  classe: "Mago", caminho: "Bruxo", nivel: 2, attributes: {}, trained: [], proficiencies: [], patrono: "", powers: [], features: []
}).valid, true);
assert.equal(T20.prerequisiteStatus(witchOnlyPower, {
  classe: "Mago", caminho: "Mago", nivel: 2, attributes: {}, trained: [], proficiencies: [], patrono: "", powers: [], features: []
}).valid, false);
const improvedHeritage = t20Context.T20_DATA.classPowers.Mago.find(power => power.name === "Herança Aprimorada");
assert.equal(T20.prerequisiteStatus(improvedHeritage, {
  classe: "Mago", caminho: "Feiticeiro", linhagem: "Dracônica", nivel: 6, attributes: {},
  trained: [], proficiencies: [], patrono: "", powers: [], features: []
}).valid, true);
const superiorHeritage = t20Context.T20_DATA.classPowers.Mago.find(power => power.name === "Herança Superior");
const superiorHeritageContext = {
  classe: "Mago", caminho: "Feiticeiro", linhagem: "Dracônica", nivel: 11, attributes: {},
  trained: [], proficiencies: [], patrono: "", powers: ["Herança Aprimorada"], features: []
};
assert.equal(T20.prerequisiteStatus(superiorHeritage, superiorHeritageContext).valid, true);
assert.equal(T20.prerequisiteStatus(superiorHeritage, { ...superiorHeritageContext, powers: [] }).valid, false);
const witchCraftPower = t20Context.T20_DATA.classPowers.Mago.find(power => power.name === "Caldeirão do Bruxo");
assert.equal(T20.prerequisiteStatus(witchCraftPower, {
  classe: "Mago", caminho: "Bruxo", nivel: 2, attributes: {}, trained: ["oficio:alquimista"],
  proficiencies: [], patrono: "", powers: [], features: []
}).valid, true);
console.log("Regras T20, carga, ficha e 49 combinações de devoção verificadas.");

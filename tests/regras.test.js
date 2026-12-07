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
const bearWithoutForm = Beast.calculate({ raca: "Urso", animal: "Não", des: 1, urso_pericia: "luta" }, data);
const bearWithForm = Beast.calculate({ raca: "Urso", animal: "Sim", des: 1, urso_pericia: "luta" }, data);
assert.equal(bearWithForm.defesa - bearWithoutForm.defesa, 2);
assert.equal(bearWithForm.luta_total - bearWithoutForm.luta_total, 2);
assert.equal(bearWithForm.pontaria_total, bearWithoutForm.pontaria_total);
const bearRanged = Beast.calculate({ raca: "Urso", animal: "Sim", des: 1, urso_pericia: "pontaria" }, data);
assert.equal(bearRanged.pontaria_total - bearWithoutForm.pontaria_total, 2);
assert.equal(bearRanged.luta_total, bearWithoutForm.luta_total);
console.log("Regras e 49 combinações de devoção verificadas.");

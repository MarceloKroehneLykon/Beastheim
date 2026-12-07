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
const animal = Beast.calculate({
  nivel: 7, classe: "Guerreiro", raca: "Urso", patrono: "Miravelle",
  animal: "Sim", con: 3, des: 4, armadura: 5, limite_dex: 2,
  deslocamento: 9, desloc_extra: 1.5, urso_pericia: "luta", luta_treino: true
}, data);
assert.equal(animal.pv_max, 85);
assert.equal(animal.pm_max, 21);
assert.equal(animal.defesa, 19);
assert.equal(animal.luta_total, 9);
assert.equal(animal.desloc_total, 10.5);
assert.match(animal.punicao, /^Nível 5 — Ouro Sagrado:/);
const sheep = Beast.calculate({ raca: "Ovelha", animal: "Sim", con: 2, des: 1 }, data);
assert.equal(sheep.defesa, 13);
assert.equal(sheep.fortitude_total, 4);
assert.equal(sheep.reflexos_total, 3);
assert.equal(Beast.calculate({ raca: "Ovelha", patrono: "Aureon" }, data).punicao.startsWith("Nível 0 — Sem consequência"), true);
assert.equal(Beast.calculate({ raca: "Ovelha", patrono: "Lânis" }, data).punicao, "Mesmo criador: sem punição divina.");
for (const [race, [realm, creator]] of Object.entries(Beast.races)) {
  for (const god of Object.keys(data.powers)) {
    if (god !== creator) assert.ok(data.curses[realm + "|" + god], race + " / " + god);
    assert.ok(Beast.calculate({ raca: race, patrono: god }, data).punicao);
  }
}
assert.equal(Object.values(data.powers).every(powers => powers.length === 3), true);
console.log("Regras e 49 combinações de devoção verificadas.");

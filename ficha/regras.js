/* Motor compartilhado pela ficha web e pelo PDF AcroForm. */
var Beast = (function () {
  var classes = {
    "Bárbaro": [24, 6, 3], "Paladino": [20, 5, 3],
    "Guerreiro": [20, 5, 3], "Ladino": [12, 3, 4],
    "Bardo": [12, 3, 4], "Mago": [8, 2, 6], "Clérigo": [16, 4, 5]
  };
  var races = {
    "Leão": ["Solária", "Aureon", "Paladino"],
    "Rato": ["Escória", "Vexis", "Ladino"],
    "Ovelha": ["Alvura", "Lânis", "Clérigo"],
    "Lobo": ["Uivo-Negro", "Kragor", "Bárbaro"],
    "Urso": ["Forja-Funda", "Brundor", "Guerreiro"],
    "Gato": ["Veludo", "Miravelle", "Bardo"],
    "Morcego": ["Nocturna", "Nyxar", "Mago"]
  };
  var racialAttributes = {
    "Leão": { for: 1, con: 1, car: 1 },
    "Rato": { des: 3, car: -1 },
    "Ovelha": { sab: 2, con: 1 },
    "Lobo": { for: 1, con: 2 },
    "Urso": { for: 2, con: 1 },
    "Gato": { car: 2, con: 1 },
    "Morcego": { int: 2, sab: 1 }
  };
  var attributes = ["for", "des", "con", "int", "sab", "car"];
  var experienceThresholds = [
    0, 1000, 3000, 6000, 10000, 15000, 21000, 28000, 36000, 45000,
    55000, 66000, 78000, 91000, 105000, 120000, 136000, 153000, 171000, 190000
  ];
  // id, nome, atributo, exige treinamento, penalidade de armadura
  var skills = [
    ["acrobacia", "Acrobacia", "des", false, true],
    ["adestramento", "Adestramento", "car", true, false],
    ["atletismo", "Atletismo", "for", false, false],
    ["atuacao", "Atuação", "car", true, false],
    ["cavalgar", "Cavalgar", "des", false, false],
    ["conhecimento", "Conhecimento", "int", true, false],
    ["cura", "Cura", "sab", false, false],
    ["diplomacia", "Diplomacia", "car", false, false],
    ["enganacao", "Enganação", "car", false, false],
    ["fortitude", "Fortitude", "con", false, false],
    ["furtividade", "Furtividade", "des", false, true],
    ["guerra", "Guerra", "int", true, false],
    ["iniciativa", "Iniciativa", "des", false, false],
    ["intimidacao", "Intimidação", "car", false, false],
    ["intuicao", "Intuição", "sab", false, false],
    ["investigacao", "Investigação", "int", false, false],
    ["jogatina", "Jogatina", "car", true, false],
    ["ladinagem", "Ladinagem", "des", true, true],
    ["luta", "Luta", "for", false, false],
    ["misticismo", "Misticismo", "int", true, false],
    ["nobreza", "Nobreza", "int", true, false],
    ["oficio", "Ofício 1", "int", true, false],
    ["oficio2", "Ofício 2", "int", true, false],
    ["percepcao", "Percepção", "sab", false, false],
    ["pilotagem", "Pilotagem", "des", true, false],
    ["pontaria", "Pontaria", "des", false, false],
    ["reflexos", "Reflexos", "des", false, false],
    ["religiao", "Religião", "sab", true, false],
    ["sobrevivencia", "Sobrevivência", "sab", false, false],
    ["vontade", "Vontade", "sab", false, false]
  ];
  function number(v) {
    var n = Number(v);
    return isFinite(n) ? n : 0;
  }
  function levelFromExperience(experience) {
    var xp = Math.max(0, Math.floor(number(experience)));
    var level = 1;
    for (var index = 1; index < experienceThresholds.length; index++) {
      if (xp < experienceThresholds[index]) break;
      level = index + 1;
    }
    return level;
  }
  function experienceForLevel(level) {
    var normalized = Math.max(1, Math.min(20, Math.floor(number(level) || 1)));
    return experienceThresholds[normalized - 1];
  }
  function enabled(v) { return v === true || v === "Sim" || v === "Yes" || v === "1"; }
  function racialSkillBonuses(v, id) {
    if (!enabled(v.animal)) return [];
    if (v.raca === "Rato" && id === "furtividade") {
      return [{ power: "Mestre da Infiltração", bonus: 2 }];
    }
    if (v.raca === "Ovelha" && (id === "fortitude" || id === "reflexos")) {
      return [{ power: "Lã Protetora", bonus: 2 }];
    }
    if (v.raca === "Urso" && id === v.urso_pericia && (id === "luta" || id === "pontaria")) {
      return [{ power: "Colosso da Montanha", bonus: 2 }];
    }
    return [];
  }
  function calculate(v, data) {
    var level = Math.max(1, Math.min(20, Math.floor(number(v.nivel) || 1)));
    var classe = classes[v.classe], race = races[v.raca];
    var bonuses = racialAttributes[v.raca] || {}, totals = {};
    for (var a = 0; a < attributes.length; a++) {
      var attribute = attributes[a];
      totals[attribute] = number(v[attribute]) + number(bonuses[attribute]);
    }
    var con = totals.con, dex = totals.des;
    var animal = enabled(v.animal);
    var half = Math.floor(level / 2), training = level < 7 ? 2 : level < 15 ? 4 : 6;
    var dexDefense = v.limite_dex === "" || v.limite_dex == null ? dex : Math.min(dex, number(v.limite_dex));
    var bear = animal && v.raca === "Urso", sheep = animal && v.raca === "Ovelha";
    var carried = 0;
    for (var itemIndex = 1; itemIndex <= 20; itemIndex++) {
      carried += number(v["item_" + itemIndex + "_quantidade"]) * number(v["item_" + itemIndex + "_peso"]);
    }
    carried = Math.round(carried * 1000000) / 1000000;
    var carryLimit = Math.max(0, 10 + (totals.for < 0 ? totals.for : totals.for * 2));
    var carryMaximum = carryLimit * 2;
    var overloaded = carried > carryLimit;
    var overMaximum = carried > carryMaximum;
    var carryPenalty = overloaded ? -5 : 0;
    var carryStatus = overMaximum
      ? "Acima do limite absoluto. Reduza itens: não é possível carregar mais que o dobro da capacidade."
      : overloaded
        ? "Sobrecarregado: penalidade de armadura −5 e deslocamento −3 m."
        : "Carga dentro do limite.";
    var out = {
      metade: half,
      reino: race ? race[0] : "",
      criador: race ? race[1] : "",
      sinergia: race ? race[2] + (v.classe === race[2] ? " — sinergia natural" : " — classe sugerida; escolha livre") : "",
      pv_max: classe ? Math.max(1, classe[0] + con) + (level - 1) * Math.max(1, classe[1] + con) + number(v.pv_extra) + (bear ? 2 * level : 0) : "",
      pm_max: classe ? classe[2] * level + number(v.pm_extra) : "",
      defesa: 10 + dexDefense + number(v.armadura) + number(v.escudo) + number(v.defesa_extra) + (bear || sheep ? 2 : 0),
      desloc_total: Math.max(0, number(v.deslocamento) + number(v.desloc_extra) - (overloaded ? 3 : 0)),
      penalidade_total: number(v.penalidade) + carryPenalty,
      carga_total: carried,
      carga_limite: carryLimit,
      carga_maxima: carryMaximum,
      carga_status: carryStatus,
      punicao: "",
      poder_opcoes: data.powers[v.patrono] ? data.powers[v.patrono].join(" • ") : "",
      poderes_raciais: data.racialPowers[v.raca] || ""
    };
    for (var j = 0; j < attributes.length; j++) {
      var key = attributes[j];
      out[key + "_racial"] = number(bonuses[key]);
      out[key + "_total"] = totals[key];
    }
    if (race && v.patrono) {
      if (race[1] === v.patrono) out.punicao = "Mesmo criador: sem punição divina.";
      else {
        var curse = data.curses[race[0] + "|" + v.patrono];
        out.punicao = curse ? curse.name + ": " + curse.effect : "Combinação não encontrada na tabela de punições.";
      }
    }
    for (var i = 0; i < skills.length; i++) {
      var skill = skills[i], id = skill[0], trained = enabled(v[id + "_treino"]);
      var racialBonusSources = racialSkillBonuses(v, id);
      var racial = racialBonusSources.reduce(function (total, source) { return total + source.bonus; }, 0);
      var cursePenalty = 0;
      if (v.raca === "Leão" && v.patrono === "Vexis" && id === "furtividade") cursePenalty -= 3;
      if (v.raca === "Urso" && v.patrono === "Vexis" &&
          (id === "atletismo" || (id === "luta" && enabled(v.punicao_teste_forca)))) cursePenalty -= 2;
      if (v.raca === "Lobo" && v.patrono === "Vexis" && id === "enganacao" && enabled(v.punicao_lealdade)) cursePenalty -= 2;
      if (v.raca === "Leão" && v.patrono === "Miravelle" &&
          (id === "furtividade" || id === "enganacao") && enabled(v.punicao_orgulho)) cursePenalty -= 2;
      if (v.raca === "Ovelha" && v.patrono === "Miravelle" && id === "diplomacia" && enabled(v.punicao_la)) cursePenalty -= 1;
      if (v.raca === "Ovelha" && v.patrono === "Vexis" && id === "furtividade" && enabled(v.punicao_ouro)) cursePenalty -= 2;
      if (v.raca === "Rato" && v.patrono === "Kragor" && id === "fortitude" && enabled(v.punicao_fome)) cursePenalty -= 2;
      out[id + "_atributo"] = totals[skill[2]];
      out[id + "_total"] = half + totals[skill[2]] + (trained ? training : 0) + number(v[id + "_outros"]) + racial + cursePenalty + (skill[4] ? number(v.penalidade) + carryPenalty : 0);
    }
    for (var subtotalIndex = 1; subtotalIndex <= 20; subtotalIndex++) {
      out["item_" + subtotalIndex + "_subtotal"] = Math.round(
        number(v["item_" + subtotalIndex + "_quantidade"]) * number(v["item_" + subtotalIndex + "_peso"]) * 1000000
      ) / 1000000;
    }
    return out;
  }
  return {
    classes: classes, races: races, racialAttributes: racialAttributes, skills: skills,
    experienceThresholds: experienceThresholds,
    levelFromExperience: levelFromExperience,
    experienceForLevel: experienceForLevel,
    racialSkillBonuses: racialSkillBonuses, calculate: calculate
  };
}());
if (typeof module !== "undefined" && module.exports) module.exports = Beast;

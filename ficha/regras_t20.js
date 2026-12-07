var T20Rules = (function () {
  "use strict";
  var classLevels = {
    barbaro: "Bárbaro", bardo: "Bardo", guerreiro: "Guerreiro",
    ladino: "Ladino", paladino: "Paladino", clerigo: "Clérigo",
    arcanista: "Mago"
  };
  var attributeNames = {
    for: "for", forca: "for", des: "des", destreza: "des",
    con: "con", constituicao: "con", int: "int", inteligencia: "int",
    sab: "sab", sabedoria: "sab", car: "car", carisma: "car"
  };
  var skillsByName = {};
  Beast.skills.forEach(function (skill) {
    skillsByName[normalize(skill[1])] = skill[0];
  });
  skillsByName[normalize("Ofício")] = "oficio";

  function normalize(value) {
    return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  }
  function number(value) {
    var result = Number(value);
    return isFinite(result) ? result : 0;
  }
  function levelRequirements(text, classe, level) {
    var pattern = /(\d+)\s*[º°o]?\s*nível\s+de\s+([a-zá-ú]+)/ig;
    var missing = [], unsupported = [], match;
    while ((match = pattern.exec(text))) {
      var isCharacterLevel = normalize(match[2]) === "personagem";
      var requiredClass = isCharacterLevel ? classe : classLevels[normalize(match[2])];
      if (!requiredClass) unsupported.push(match[0]);
      else if (classe !== requiredClass || level < Number(match[1])) missing.push(match[1] + "º nível de " + requiredClass);
    }
    return { missing: missing, unsupported: unsupported };
  }
  var pointBuyAttributes = ["for", "des", "con", "int", "sab", "car"];
  var pointBuyCosts = { "-1": -1, "0": 0, "1": 1, "2": 2, "3": 4, "4": 7 };
  function attributePoints(values) {
    var spent = 0;
    for (var i = 0; i < pointBuyAttributes.length; i++) {
      var value = values[pointBuyAttributes[i]];
      if (value === "" || value == null || !Object.prototype.hasOwnProperty.call(pointBuyCosts, String(value))) {
        return { valid: false, spent: null, remaining: null };
      }
      spent += pointBuyCosts[String(value)];
    }
    return { valid: true, spent: spent, remaining: 10 - spent };
  }
  function canAdjustAttribute(values, attribute, direction) {
    var current = attributePoints(values);
    if (!current.valid || pointBuyAttributes.indexOf(attribute) === -1 || (direction !== 1 && direction !== -1)) return false;
    var next = Object.assign({}, values);
    next[attribute] = String(Number(values[attribute]) + direction);
    var result = attributePoints(next);
    return result.valid && (result.remaining >= 0 || result.spent < current.spent);
  }
  function arcanistPath(values) {
    if (values.classe !== "Mago") return "";
    return ["Mago", "Bruxo", "Feiticeiro"].indexOf(values.magias_caminho) !== -1 ? values.magias_caminho : "Mago";
  }
  function arcanistProgress(values) {
    var path = arcanistPath(values);
    if (!path) return null;
    var level = Math.max(1, Math.min(20, Math.floor(number(values.nivel) || 1)));
    var circle = 1 + Math.floor((level - 1) / 4);
    return {
      path: path,
      circle: circle,
      baseSpells: path === "Feiticeiro" ? 3 + Math.floor((level - 1) / 2)
        : path === "Mago" ? 4 + level - 1 + circle - 1 : 3 + level - 1
    };
  }
  function arcanistSpellStatus(values, extraSpells) {
    var progress = arcanistProgress(values);
    if (!progress) return null;
    var baseSpells = knownSpells(values);
    var spells = baseSpells.concat(extraSpells || []);
    var baseUnique = new Set(baseSpells.map(normalize).filter(Boolean));
    var normalized = spells.map(normalize).filter(Boolean);
    var unique = Array.from(new Set(normalized));
    var circles = {};
    for (var circle = 1; circle <= 5; circle++) {
      circles[circle] = String(values["magias_circulo_" + circle] || "").trim()
        ? knownSpells({ ["magias_circulo_" + circle]: values["magias_circulo_" + circle] }).length
        : 0;
    }
    return {
      progress: progress,
      knownCount: unique.length,
      baseKnownCount: baseUnique.size,
      duplicateCount: normalized.length - unique.length,
      circleCounts: circles,
      unavailableCircles: Object.keys(circles).map(Number).filter(function (circle) {
        return circle > progress.circle && circles[circle] > 0;
      }),
      missingNewCircle: progress.path === "Mago" && !String(values.magias || "").trim()
        ? Array.from({ length: Math.max(0, progress.circle - 1) }, function (_, index) { return index + 2; })
          .filter(function (circle) { return circles[circle] === 0; })
        : []
    };
  }
  function spellAttribute(values) {
    if (pointBuyAttributes.indexOf(values.magias_atributo) !== -1) return values.magias_atributo;
    if (values.classe === "Mago") return arcanistPath(values) === "Feiticeiro" ? "car" : "int";
    return { "Bardo": "car", "Clérigo": "sab" }[values.classe] || "";
  }
  function spellDC(values, result) {
    var attribute = spellAttribute(values);
    if (!attribute) return "";
    var level = Math.max(1, Math.min(20, Math.floor(number(values.nivel) || 1)));
    return 10 + Math.floor(level / 2) + number(result[attribute + "_total"]);
  }
  function knownSpells(values) {
    return spellEntries(values).map(function (entry) { return entry.name; });
  }
  function spellNamesFromText(text) {
    var spells = [];
    String(text || "").split(/\n/).forEach(function (line) {
      line.split(/[—–]/)[0].split(/[,;]+/).forEach(function (spell) {
        var name = spell.split(/\s*(?:\(|-)\s*/)[0].trim();
        if (name) spells.push(name);
      });
    });
    return spells;
  }
  function spellEntries(values) {
    return ["magias", "magias_circulo_1", "magias_circulo_2", "magias_circulo_3", "magias_circulo_4", "magias_circulo_5"]
      .reduce(function (entries, field) {
        var circleMatch = field.match(/^magias_circulo_(\d)$/);
        spellNamesFromText(values[field]).forEach(function (name) {
          entries.push({ name: name, circle: circleMatch ? Number(circleMatch[1]) : 0, field: field });
        });
        return entries;
      }, []);
  }
  function spellSchools() {
    return Array.from(new Set((T20_SPELLS || []).map(function (spell) { return spell[2]; })));
  }
  function spellCircleAtLevel(values) {
    var level = Math.max(1, Math.min(20, Math.floor(number(values.nivel) || 1)));
    if (values.classe === "Mago") return arcanistProgress(values).circle;
    if (values.classe === "Bardo") return level >= 14 ? 4 : level >= 10 ? 3 : level >= 6 ? 2 : 1;
    if (values.classe === "Clérigo") return Math.min(5, 1 + Math.floor((level - 1) / 4));
    return 0;
  }
  function bardoSchools(values) {
    return ["bardo_escola_1", "bardo_escola_2", "bardo_escola_3"]
      .map(function (field) { return String(values[field] || ""); }).filter(Boolean);
  }
  function spellProfiles(values, powers) {
    var circle = spellCircleAtLevel(values);
    if (values.classe === "Mago") return [{ lists: ["arcana"], maxCircle: circle }];
    if (values.classe === "Bardo") return [{ lists: ["arcana"], maxCircle: circle, schools: bardoSchools(values) }];
    if (values.classe === "Clérigo") return [{ lists: ["divina"], maxCircle: circle }];
    var hasPrayer = (powers || []).some(function (power) {
      return (typeof power === "string" ? power : power.name) === "Orar";
    });
    var profiles = hasPrayer ? [{ lists: ["divina"], maxCircle: 1 }] : [];
    if (values.magias_outra_fonte === "Sim") {
      var selectedList = values.magias_lista_externa;
      var lists = selectedList === "ambas" ? ["arcana", "divina"]
        : ["arcana", "divina"].indexOf(selectedList) !== -1 ? [selectedList] : [];
      var maxCircle = Math.max(0, Math.min(5, Math.floor(number(values.magias_circulo_maximo))));
      if (lists.length && maxCircle) profiles.push({ lists: lists, maxCircle: maxCircle });
    }
    return profiles;
  }
  function spellRecords(name) {
    var normalized = normalize(name);
    return (T20_SPELLS || []).filter(function (spell) { return normalize(spell[0]) === normalized; });
  }
  function spellEntryIssue(entry, profiles) {
    var records = spellRecords(entry.name);
    if (!records.length) return { severity: "manual", field: entry.field, message: "“" + entry.name + "” não consta no catálogo básico; confira lista, círculo e escola com o mestre." };
    if (!profiles.length) return { severity: "manual", field: entry.field, message: "“" + entry.name + "”: informe uma fonte mágica reconhecida para validar lista, círculo e escola." };
    var matchingList = records.filter(function (spell) {
      return profiles.some(function (profile) { return profile.lists.indexOf(spell[3]) !== -1; });
    });
    if (!matchingList.length) return { severity: "invalid", field: entry.field, message: "“" + entry.name + "” não pertence à lista de magias desta classe ou fonte." };
    var matchingSchool = matchingList.filter(function (spell) {
      return profiles.some(function (profile) {
        return profile.lists.indexOf(spell[3]) !== -1 && (!profile.schools || !profile.schools.length || profile.schools.indexOf(spell[2]) !== -1);
      });
    });
    if (!matchingSchool.length) return { severity: "invalid", field: entry.field, message: "“" + entry.name + "” pertence a uma escola não escolhida para esta classe." };
    var matchingCircle = matchingSchool.filter(function (spell) {
      return !entry.circle || spell[1] === entry.circle;
    });
    if (!matchingCircle.length) {
      var availableCircles = matchingSchool.map(function (spell) { return spell[1]; }).sort();
      return { severity: "invalid", field: entry.field, message: "“" + entry.name + "” pertence ao " + availableCircles.join("º/") + "º círculo, não ao " + entry.circle + "º." };
    }
    if (!matchingCircle.some(function (spell) {
      return profiles.some(function (profile) { return profile.lists.indexOf(spell[3]) !== -1 && spell[1] <= profile.maxCircle; });
    })) {
      return { severity: "invalid", field: entry.field, message: "“" + entry.name + "” excede o círculo máximo acessível no nível atual." };
    }
    return null;
  }
  function spellValidation(values, powers) {
    var entries = spellEntries(values);
    var profiles = spellProfiles(values, powers);
    var issues = [];
    if (values.classe === "Bardo") {
      var schools = bardoSchools(values);
      if (schools.length !== 3 || new Set(schools).size !== 3 || schools.some(function (school) { return spellSchools().indexOf(school) === -1; })) {
        issues.push({ severity: "invalid", field: "bardo_escola_1", message: "Bardo precisa escolher três escolas de magia diferentes para validar sua lista." });
      }
    }
    if (!entries.length) return { issues: issues, valid: !issues.length, manual: false };
    if (!profiles.length) {
      issues.push({ severity: "manual", field: "magias_outra_fonte", message: "A ficha não reconhece uma fonte mágica ou progressão para esta classe; confirme suas magias manualmente." });
    }
    entries.forEach(function (entry) {
      var issue = spellEntryIssue(entry, profiles);
      if (issue) issues.push(issue);
    });
    var seen = new Set();
    entries.forEach(function (entry) {
      var name = normalize(entry.name);
      if (seen.has(name)) issues.push({ severity: "invalid", field: entry.field, message: "“" + entry.name + "” está registrada mais de uma vez." });
      seen.add(name);
    });
    return {
      issues: issues,
      valid: !issues.some(function (issue) { return issue.severity === "invalid"; }),
      manual: issues.some(function (issue) { return issue.severity === "manual"; })
    };
  }
  function spellChoiceIssues(names, context, powerName) {
    var profile = null;
    var circle = spellCircleAtLevel({ classe: context.classe, caminho: context.caminho, magias_caminho: context.caminho, nivel: context.nivel });
    if (powerName === "Orar" && context.classe === "Paladino") profile = { lists: ["divina"], maxCircle: 1 };
    else if (powerName === "Conhecimento Mágico" && context.classe === "Clérigo") profile = { lists: ["divina"], maxCircle: circle };
    else if (powerName === "Conhecimento Mágico" && context.classe === "Bardo") {
      profile = { lists: ["arcana"], maxCircle: circle, schools: context.bardoSchools || [] };
    }
    else if (powerName === "Conhecimento Mágico" && context.classe === "Mago") profile = { lists: ["arcana"], maxCircle: circle };
    else if (powerName === "Aumentar Repertório" && context.classe === "Bardo") {
      profile = { lists: ["arcana", "divina"], maxCircle: circle, schools: context.bardoSchools || [] };
    } else if (powerName === "Herança Feérica" && context.classe === "Mago"
      && arcanistPath({ classe: context.classe, magias_caminho: context.caminho }) === "Feiticeiro") {
      profile = { lists: ["arcana", "divina"], maxCircle: 1, schools: ["Encantamento", "Ilusão"] };
    }
    if (["Conhecimento Mágico", "Aumentar Repertório"].indexOf(powerName) !== -1
      && context.classe === "Bardo" && profile && profile.schools && (profile.schools.length !== 3
      || new Set(profile.schools).size !== 3
      || profile.schools.some(function (school) { return spellSchools().indexOf(school) === -1; }))) {
      return [{ severity: "invalid", message: "selecione três escolas de magia diferentes antes de usar este poder" }];
    }
    return names.map(function (name) {
      var issue = spellEntryIssue({ name: name, circle: 0, field: "" }, profile ? [profile] : []);
      return issue;
    }).filter(Boolean);
  }
  function classFeatures(classe, level) {
    var entries = T20_DATA.classFeatures.find(function (item) { return item.class === classe; });
    if (!entries) return [];
    return entries.features.filter(function (feature) { return feature.nivel <= level; })
      .map(function (feature) {
        var details = "";
        var steps = 1 + Math.floor((level - 1) / 4);
        if (classe === "Bárbaro") {
          if (feature.nome === "Fúria") {
            var furySteps = Math.floor((level - 1) / 5);
            var furyBonus = (2 + furySteps) * (level >= 20 ? 2 : 1);
            details = " (até +" + furyBonus + " em ataque e dano corpo a corpo; até " + (2 + furySteps) + " PM)";
          } else if (feature.nome === "Instinto Selvagem") {
            details = " (+" + (1 + Math.floor((level - 3) / 6)) + " em dano, Percepção e Reflexos)";
          } else if (feature.nome === "Redução de Dano") {
            details = " (redução de dano " + Math.min(10, 2 * (1 + Math.floor((level - 5) / 3))) + ")";
          }
        } else if (classe === "Guerreiro" && feature.nome === "Ataque Especial") {
          details = " (até +" + (4 * steps) + " em ataque ou dano; até " + steps + " PM)";
        } else if (classe === "Bardo" && feature.nome === "Inspiração") {
          details = " (até +" + steps + " em perícias; até " + (2 * steps) + " PM)";
        } else if (classe === "Ladino" && feature.nome === "Ataque Furtivo") {
          details = " (+" + (1 + Math.floor((level - 1) / 2)) + "d6, quando aplicável)";
        } else if (classe === "Paladino" && feature.nome === "Golpe Divino") {
          details = " (até +" + steps + "d8, mais Carisma no ataque; até " + (steps + 1) + " PM)";
        } else if (classe === "Paladino" && feature.nome === "Cura pelas Mãos") {
          var healingSteps = 1 + Math.floor((level - 2) / 4);
          details = " (até " + healingSteps + "d8+" + healingSteps + " PV; até " + healingSteps + " PM)";
        } else if ((classe === "Mago" || classe === "Clérigo") && feature.nome === "Magias") {
          details = " (até " + steps + "º círculo)";
        } else if (classe === "Bardo" && feature.nome === "Magias") {
          details = " (até " + (level < 6 ? 1 : Math.min(4, 2 + Math.floor((level - 6) / 4))) + "º círculo)";
        }
        return feature.nivel + "º — " + feature.nome + details;
      });
  }
  function classPowerSlots(classe, level) {
    if (!T20_DATA.classes[classe]) return 0;
    return Math.max(0, level - 1);
  }
  function tormentaNames(powers) {
    var names = new Set((T20_DATA.generalTormenta || []).map(function (power) { return normalize(power.name); }));
    return Array.from(new Set(powers.map(function (power) {
      var name = normalize(typeof power === "string" ? power : power.name);
      return names.has(name) || (typeof power !== "string" && power.tormentaHeranca) ? name : "";
    }).filter(Boolean)));
  }
  function tormentaPenalty(powers) {
    return Math.ceil(tormentaNames(powers.filter(function (power) {
      return typeof power === "string" || !power.tormentaHeranca;
    })).length / 2);
  }
  function derivePowerHistory(values, attributes, trained, powers, choiceLevel, proficiencies) {
    var earlier = (powers || []).filter(function (power) {
      if (typeof power === "string") return true;
      var level = Number(power.level) || 1;
      return power.source === "external" ? level <= choiceLevel : level < choiceLevel;
    });
    var derivedAttributes = Object.assign({}, attributes || {});
    var derivedSkills = (trained || []).slice();
    var derivedProficiencies = (proficiencies || []).slice();
    earlier.forEach(function (power) {
      if (typeof power === "string") return;
      if (power.name === "Aumento de Atributo") {
        var attribute = attributeId(power.choice);
        if (attribute) derivedAttributes[attribute] = number(derivedAttributes[attribute]) + 1;
      } else if (power.name === "Treinamento em Perícia") {
        var skill = skillId(power.choice);
        if (skill && derivedSkills.indexOf(skill) === -1) derivedSkills.push(skill);
      } else if (power.name === "Proficiência" && power.choice
        && derivedProficiencies.map(normalize).indexOf(normalize(power.choice)) === -1) {
        derivedProficiencies.push(power.choice);
      }
    });
    var names = earlier.map(function (power) { return typeof power === "string" ? power : power.name; });
    if (arcanistPath(values) === "Feiticeiro" && values.arcano_linhagem === "Feérica"
      && names.indexOf("Herança Superior") !== -1) {
      derivedAttributes.car = number(derivedAttributes.car) + 2;
    }
    var losses = tormentaPenalty(earlier);
    for (var index = 1; index <= losses; index++) {
      var target = arcanistPath(values) === "Feiticeiro" && values.arcano_linhagem === "Rubra"
        ? values["arcano_perda_" + index] || "car" : "car";
      derivedAttributes[target] = number(derivedAttributes[target]) - 1;
    }
    return {
      level: choiceLevel,
      attributes: derivedAttributes,
      trained: derivedSkills,
      proficiencies: derivedProficiencies,
      powers: earlier,
      powerNames: names
    };
  }
  function applyTormentaEffects(values, result, powers) {
    var names = tormentaNames(powers);
    var out = Object.assign({}, result);
    if (!names.length) return out;
    var bonus = 1 + Math.floor((names.length - 1) / 2);
    function has(name) { return names.indexOf(normalize(name)) !== -1; }
    function addSkills(ids) {
      ids.forEach(function (id) { out[id + "_total"] += bonus; });
    }
    if (has("Antenas")) addSkills(["iniciativa", "percepcao", "vontade"]);
    if (has("Articulações Flexíveis")) addSkills(["acrobacia", "furtividade", "reflexos"]);
    if (has("Mãos Membranosas")) addSkills(["atletismo", "fortitude"]);
    if (has("Olhos Vermelhos")) addSkills(["intimidacao"]);
    if (has("Carapaça")) out.defesa += bonus;
    if (has("Empunhadura Rubra") && values.empunhadura_rubra === "Sim") out.luta_total += bonus;
    return out;
  }
  function tormentaSummary(powers) {
    var names = tormentaNames(powers), count = names.length;
    if (!count) return [];
    var steps = Math.floor((count - 1) / 2), bonus = 1 + steps;
    var summaries = {
      "Anatomia Insana": Math.min(100, 25 * bonus) + "% de chance de ignorar dano adicional de crítico ou ataque furtivo",
      "Armamento Aberrante": "+" + steps + " passo(s) de dano da arma criada",
      "Asas Insetoides": "voo " + (9 + 1.5 * (count - 1)) + " m até o fim do turno",
      "Corpo Aberrante": "+" + (1 + Math.floor((count - 1) / 4)) + " passo(s) no dano desarmado",
      "Cuspir Enxame": "dano base 2d6; até +" + steps + "d6 com PM adicionais",
      "Dentes Afiados": "mordida 1d4; ataque extra condicionado ao gasto de PM",
      "Desprezar a Realidade": Math.min(50, 20 + 5 * steps) + "% de chance de falha dos efeitos contra você enquanto ativo",
      "Empunhadura Rubra": "+" + bonus + " em Luta enquanto ativa",
      "Fome de Mana": "até " + count + " PM temporários por cena",
      "Larva Explosiva": (4 + 2 * steps) + "d4 de ácido nas condições do poder",
      "Legião Aberrante": "+" + bonus + " contra manobras e efeitos que tenham você como alvo",
      "Mãos Membranosas": "+" + bonus + " em Atletismo, Fortitude e agarrar",
      "Membros Estendidos": "+" + (1.5 * (1 + Math.floor((count - 1) / 4))) + " m de alcance natural corpo a corpo",
      "Membros Extras": "duas patas com ataques extras mediante gasto de PM",
      "Mente Aberrante": "+" + bonus + " contra efeitos mentais e " + bonus + "d6 de dano psíquico nas condições do poder",
      "Olhos Vermelhos": "visão no escuro e +" + bonus + " em Intimidação",
      "Pele Corrompida": "redução " + (2 * bonus) + " contra ácido, eletricidade, fogo, frio, luz e trevas",
      "Sangue Ácido": count + " de ácido ao atacante corpo a corpo",
      "Visco Rubro": "+" + bonus + " no dano corpo a corpo enquanto ativo",
      "Antenas": "+" + bonus + " em Iniciativa, Percepção e Vontade",
      "Articulações Flexíveis": "+" + bonus + " em Acrobacia, Furtividade e Reflexos",
      "Carapaça": "+" + bonus + " na Defesa"
    };
    return Object.keys(summaries).filter(function (name) { return names.indexOf(normalize(name)) !== -1; })
      .map(function (name) { return name + ": " + summaries[name] + "."; });
  }
  function externalPowerPlan(text, level, classe, patrono, beastData, caminho) {
    var classPowers = (T20_DATA.classPowers[classe] || []).filter(function (power) {
      return power.name.indexOf("Caminho do Arcanista:") !== 0 && power.name !== "Herança Básica"
        && power.name.indexOf("Linhagem ") !== 0;
    });
    if (T20_DATA.classes[classe]) classPowers.push({ name: "Aumento de Atributo" });
    var general = (T20_DATA.generalCombat || []).concat(T20_DATA.generalDestiny || [],
      T20_DATA.generalMagic || [], T20_DATA.generalTormenta || []);
    var divine = (beastData.powers[patrono] || []).map(function (name) { return { name: name }; });
    var catalog = classPowers.concat(general, divine);
    var result = { entries: [], reasons: [] };
    String(text || "").split(/\n/).forEach(function (line, index) {
      if (!line.trim()) return;
      var parts = line.split("|").map(function (part) { return part.trim(); });
      var acquiredLevel = Number(parts[0]);
      var power = catalog.find(function (item) { return normalize(item.name) === normalize(parts[1]); });
      var levels = power ? levelRequirements(power.requirements || "", classe, acquiredLevel) : { missing: [], unsupported: [] };
      if (parts.length < 2 || parts.length > 3 || !/^\d+$/.test(parts[0]) || acquiredLevel < 1 || acquiredLevel > level || !power) {
        result.reasons.push("Linha " + (index + 1) + ": informe nível válido e poder do catálogo disponível à classe e à divindade.");
      } else if (levels.missing.length || levels.unsupported.length) {
        result.reasons.push("Linha " + (index + 1) + ": requisito de nível não atendido ou não reconhecido: " + levels.missing.concat(levels.unsupported).join(", ") + ".");
      } else if (power.path && (classe !== "Mago" || arcanistPath({ classe: classe, magias_caminho: caminho }) !== power.path)) {
        result.reasons.push("Linha " + (index + 1) + ": poder exige o caminho " + power.path + ".");
      } else if (power.name === "Especialista em Escola" && classe === "Mago" && arcanistPath({ classe: classe, magias_caminho: caminho }) === "Feiticeiro") {
        result.reasons.push("Linha " + (index + 1) + ": Especialista em Escola exige Bruxo ou Mago.");
      } else if (specialtyPowers[power.name] && !parts[2]) {
        result.reasons.push("Linha " + (index + 1) + ": informe a escolha específica.");
      } else if (power.name === "Proficiência" && ["armas marciais", "armas de fogo", "armaduras pesadas", "escudos", "armas exoticas"].indexOf(normalize(parts[2])) === -1) {
        result.reasons.push("Linha " + (index + 1) + ": proficiência desconhecida.");
      } else if (power.name === "Aumento de Atributo" && !attributeId(parts[2])) {
        result.reasons.push("Linha " + (index + 1) + ": atributo desconhecido.");
      } else if (isSpellLearningPower(power.name) && spellChoices(parts[2]).length !== 2) {
        result.reasons.push("Linha " + (index + 1) + ": informe duas magias diferentes separadas por ponto e vírgula.");
      } else if ((power.name === "Foco em Perícia" || power.name === "Treinamento em Perícia") && (!skillId(parts[2]) || skillId(parts[2]) === "oficio" || (power.name === "Foco em Perícia" && ["luta", "pontaria"].indexOf(skillId(parts[2])) !== -1))) {
        result.reasons.push("Linha " + (index + 1) + ": perícia inválida para o poder.");
      } else if ((power.name === "Foco em Arma" || power.name === "Especialização em Arma" || power.name === "Mestre em Arma") && !weaponGroup(parts[2])) {
        result.reasons.push("Linha " + (index + 1) + ": arma não consta do catálogo básico.");
      } else if (power.name === "Golpe Pessoal") {
        result.reasons.push("Linha " + (index + 1) + ": construção de Golpe Pessoal ainda não é validada.");
      } else {
        result.entries.push({ name: power.name, choice: parts[2] || "", level: acquiredLevel, line: index + 1 });
      }
    });
    result.entries.sort(function (a, b) { return a.level - b.level || a.line - b.line; });
    return result;
  }
  function applyClassEffects(values, result, validPowers) {
    var level = Math.max(1, Math.min(20, Math.floor(number(values.nivel) || 1)));
    var out = Object.assign({}, result);
    var manaAttributes = { "Bardo": "car_total", "Clérigo": "sab_total", "Mago": arcanistPath(values) === "Feiticeiro" ? "car_total" : "int_total", "Paladino": "car_total" };
    if (manaAttributes[values.classe]) {
      out.pm_max = Math.max(0, out.pm_max + number(out[manaAttributes[values.classe]]));
    }
    if (values.classe === "Bardo") {
      var inspiration = number(values.bardo_inspiracao);
      var maxInspiration = 1 + Math.floor((level - 1) / 4);
      if (inspiration >= 1 && inspiration <= maxInspiration && inspiration === Math.floor(inspiration)) {
        Beast.skills.forEach(function (skill) { out[skill[0] + "_total"] += inspiration; });
      }
    }
    if (values.classe === "Bárbaro" && level >= 3) {
      var instinct = 1 + Math.floor((level - 3) / 6);
      out.percepcao_total += instinct;
      out.reflexos_total += instinct;
    }
    if (values.classe === "Bárbaro" && validPowers.indexOf("Totem Espiritual") !== -1) {
      out.pm_max += out.sab_total;
    }
    if (values.classe === "Bárbaro" && validPowers.indexOf("Fúria da Savana") !== -1) {
      out.desloc_total = Math.max(0, number(values.deslocamento) + number(values.desloc_extra) + 3
        - (result.carga_total > result.carga_limite ? 3 : 0));
    }
    if (values.classe === "Ladino" && validPowers.indexOf("Fuga Formidável") !== -1 && values.fuga_formidavel === "Sim") {
      out.acrobacia_total += 5;
      out.atletismo_total += 5;
      out.desloc_total = Math.max(0, number(values.deslocamento) + number(values.desloc_extra) + 3
        - (result.carga_total > result.carga_limite ? 3 : 0));
    }
    if (values.classe === "Bárbaro" && (values.tipo_armadura === "nenhuma" || values.tipo_armadura === "leve")) {
      if (validPowers.indexOf("Pele de Aço") !== -1) out.defesa += 8;
      else if (validPowers.indexOf("Pele de Ferro") !== -1) out.defesa += 4;
    }
    if (values.classe === "Paladino") {
      var virtues = new Set(validPowers.filter(function (name) { return name.indexOf("Virtude Paladinesca:") === 0; }));
      out.pm_max += virtues.size * (virtues.size + 1) / 2;
      if (level >= 3 && values.aura_sagrada === "Sim") {
        ["fortitude", "reflexos", "vontade"].forEach(function (skill) {
          out[skill + "_total"] += out.car_total;
        });
      }
    }
    if (validPowers.indexOf("Vitalidade") !== -1) {
      out.pv_max += level;
      out.fortitude_total += 2;
    }
    if (validPowers.indexOf("Esquiva") !== -1) {
      out.defesa += 2;
      out.reflexos_total += 2;
    }
    if (validPowers.indexOf("Saque Rápido") !== -1) {
      out.iniciativa_total += 2;
    }
    if (values.classe === "Ladino" && validPowers.indexOf("Mente Criminosa") !== -1) {
      out.ladinagem_total += out.int_total;
      out.furtividade_total += out.int_total;
    }
    if (values.classe === "Ladino" && validPowers.indexOf("Sombra") !== -1) {
      out.furtividade_total += 2;
    }
    if (values.classe === "Ladino" && validPowers.indexOf("Gatuno") !== -1) {
      out.atletismo_total += 2;
    }
    if (values.classe === "Mago" && validPowers.indexOf("Poder Mágico") !== -1) {
      out.pm_max += level;
    }
    return out;
  }
  function applyArcanistEffects(values, result, powers) {
    var out = Object.assign({}, result);
    if (arcanistPath(values) !== "Feiticeiro") return out;
    var superior = powers.some(function (power) {
      return (typeof power === "string" ? power : power.name) === "Herança Superior";
    });
    if (values.arcano_linhagem === "Dracônica") {
      var initialCharisma = values.arcano_car_pv_inicial === "" || values.arcano_car_pv_inicial == null
        ? Math.max(1, Math.min(20, Math.floor(number(values.nivel) || 1))) === 1 ? number(out.car_total) : 0
        : number(values.arcano_car_pv_inicial);
      var bonus = initialCharisma * (superior ? 2 : 1);
      out.pv_max += Math.max(1, 8 + number(out.con_total) + bonus) - Math.max(1, 8 + number(out.con_total));
    }
    if (values.arcano_linhagem === "Rubra" && superior) out.pm_max += 4 * tormentaNames(powers).length;
    return out;
  }
  function originPlan(values, fixedClassSkills, inherentSkills) {
    var origin = T20_DATA.origins.find(function (item) { return item.name === values.origem; });
    var result = { skills: [], powers: [], reasons: [], selected: 0 };
    if (!origin) return result;
    var amnesic = origin.name === "Amnésico";
    var skillOptions = amnesic ? Beast.skills.map(function (skill) { return skill[0]; }) : origin.skillOptions;
    var powerOptions = T20_DATA.originPowers[origin.name] || [];
    var seen = [];
    for (var index = 1; index <= (amnesic ? 1 : 2); index++) {
      var choice = values["origem_beneficio_" + index] || "";
      if (!choice) continue;
      result.selected++;
      if (seen.indexOf(choice) !== -1) {
        result.reasons.push("Escolha benefícios de origem diferentes.");
        continue;
      }
      seen.push(choice);
      if (choice.indexOf("pericia:") === 0 && skillOptions.indexOf(choice.slice(8)) !== -1) {
        var skill = choice.slice(8);
        if (skill === "oficio") {
          var fixedCrafts = { "Assistente de Laboratório": "alquimista", "Fazendeiro": "fazendeiro", "Minerador": "minerador" };
          var craft = fixedCrafts[origin.name] || normalize(values.oficio_nome);
          if (!craft) {
            result.reasons.push("Informe a especialidade de Ofício no campo Ofício 1.");
            continue;
          }
          skill = "oficio:" + craft;
        }
        if (fixedClassSkills.indexOf(skill) !== -1) result.reasons.push(displaySkill(skill) + " já é obrigatória da classe; revise a escolha.");
        else if ((inherentSkills || []).indexOf(skill) !== -1) result.reasons.push(displaySkill(skill) + " já é concedida pela linhagem; revise a escolha.");
        else result.skills.push(skill);
      } else if (!amnesic && choice.indexOf("poder:") === 0 && powerOptions.indexOf(choice.slice(6)) !== -1) {
        var power = choice.slice(6);
        if (/\(escolha\)$/.test(power)) {
          if (!String(values.origem_poder_escolhido || "").trim()) result.reasons.push("Informe o poder escolhido para a origem.");
          else result.powers.push(String(values.origem_poder_escolhido).trim());
        } else result.powers.push(power);
      } else result.reasons.push("Benefício incompatível com a origem; escolha novamente.");
    }
    if (amnesic) {
      result.powers.push("Lembranças Graduais");
      if (String(values.origem_poder_escolhido || "").trim()) {
        result.powers.push(String(values.origem_poder_escolhido).trim());
        result.selected++;
      }
    }
    if (result.selected < 2) result.reasons.push(amnesic ? "Registre a perícia e o poder escolhidos pelo mestre." : "Escolha dois benefícios de origem.");
    return result;
  }
  function trainingPlan(values, powerSkills) {
    var hasClass = Boolean(T20_DATA.classes[values.classe]);
    var rule = T20_DATA.classes[values.classe] || { skills: [], skillChoiceGroups: [], freeSkills: 0, classSkills: [] };
    var reasons = [];
    var fixed = rule.skills.slice();
    rule.skillChoiceGroups.forEach(function (group, index) {
      var selected = values["classe_pericia_escolha_" + (index + 1)];
      if (group.indexOf(selected) !== -1 && fixed.indexOf(selected) === -1) fixed.push(selected);
      else reasons.push("Escolha uma perícia obrigatória da classe.");
    });
    var inherentSkills = arcanistPath(values) === "Feiticeiro" && values.arcano_linhagem === "Feérica" ? ["enganacao"] : [];
    var origin = originPlan(values, fixed, inherentSkills);
    powerSkills = (powerSkills || []).concat(inherentSkills);
    var originCrafts = origin.skills.filter(function (skill) { return skill.indexOf("oficio:") === 0; });
    var originSelections = origin.skills.filter(function (skill) { return skill.indexOf("oficio:") !== 0; });
    reasons = reasons.concat(origin.reasons);
    var powerSpecialties = Array.from(new Set((powerSkills || []).filter(function (skill) {
      return skill.indexOf("oficio:") === 0;
    }))).filter(function (skill) { return originCrafts.indexOf(skill) === -1; });
    var primaryCraft = normalize(values.oficio_nome);
    var allCrafts = originCrafts.concat(powerSpecialties);
    var matchingCraft = primaryCraft && allCrafts.indexOf("oficio:" + primaryCraft) !== -1;
    var baseHasCraft = fixed.indexOf("oficio") !== -1 || originSelections.indexOf("oficio") !== -1;
    var powerTraining = Array.from(new Set((powerSkills || []).filter(function (skill) {
      return Beast.skills.some(function (item) { return item[0] === skill; });
    }))).filter(function (skill) { return fixed.indexOf(skill) === -1 && originSelections.indexOf(skill) === -1; });
    if (matchingCraft && !baseHasCraft && powerTraining.indexOf("oficio") === -1) {
      if (originCrafts.indexOf("oficio:" + primaryCraft) !== -1) originSelections.push("oficio");
      else powerTraining.push("oficio");
    }
    var fixedAll = fixed.concat(originSelections, powerTraining);
    var manual = Beast.skills.filter(function (skill) {
      return values[skill[0] + "_treino"] === true || values[skill[0] + "_treino"] === "true";
    }).map(function (skill) { return skill[0]; }).filter(function (skill) {
      return fixedAll.indexOf(skill) === -1;
    });
    var classSelections = manual.filter(function (skill) { return rule.classSkills.indexOf(skill) !== -1; });
    var otherSelections = manual.filter(function (skill) { return rule.classSkills.indexOf(skill) === -1; });
    var intBonus = hasClass ? Math.max(0, number(values.int) + number((Beast.racialAttributes[values.raca] || {}).int)) : 0;
    var extra = Math.max(0, Math.floor(number(values.treinos_extra)));
    var allowedManual = rule.freeSkills + intBonus + extra;
    var allowedOther = intBonus + extra;
    if (classSelections.length + otherSelections.length > allowedManual) reasons.push("As perícias escolhidas excedem o limite de " + allowedManual + " treinamentos livres da classe, Inteligência e poderes.");
    if (otherSelections.length > allowedOther) reasons.push("Perícias fora da lista da classe excedem os " + intBonus + " treinamentos por Inteligência e " + extra + " extra(s).");
    var validManual = hasClass && manual.length <= allowedManual && otherSelections.length <= allowedOther;
    if (!hasClass && manual.length) reasons.push("Selecione uma classe para validar as perícias livres.");
    if (!validManual && manual.length) reasons.push("As escolhas livres permanecem marcadas para revisão, mas não recebem bônus de treinamento até corrigir os limites.");
    var originSlots = originSelections.length;
    var additionalCrafts = allCrafts.filter(function (skill) {
      return !(matchingCraft && skill === "oficio:" + primaryCraft);
    });
    var slots = rule.skills.length + rule.skillChoiceGroups.length + rule.freeSkills + intBonus + originSlots + extra + powerTraining.length + additionalCrafts.length;
    var selected = Array.from(new Set(fixedAll.concat(validManual ? manual : [], additionalCrafts)));
    return {
      fixed: Array.from(new Set(fixedAll)),
      origin: origin,
      slots: slots,
      selected: selected,
      limit: slots,
      classSelections: classSelections,
      otherSelections: otherSelections,
      manualCount: classSelections.length + otherSelections.length,
      validManual: validManual,
      allowedManual: allowedManual,
      allowedOther: allowedOther,
      valid: reasons.length === 0,
      reasons: reasons
    };
  }
  function displaySkill(id) {
    var entry = Beast.skills.find(function (skill) { return skill[0] === id; });
    return entry ? entry[1] : id;
  }
  function skillId(name) {
    var craft = String(name || "").match(/^\s*of[ií]cio\s*\(\s*([^)]+?)\s*\)\s*$/i);
    if (craft && normalize(craft[1])) return "oficio:" + normalize(craft[1]);
    return skillsByName[normalize(name)] || "";
  }
  function prerequisiteStatus(power, context) {
    var text = String(power.requirements || "").trim();
    var missing = [], unsupported = [];
    var remaining = text;
    if (power.path && (context.classe !== "Mago" || arcanistPath({ classe: context.classe, magias_caminho: context.caminho }) !== power.path)) missing.push("caminho " + power.path);
    if (["Herança Aprimorada", "Herança Superior"].indexOf(power.name) !== -1 && context.classe === "Mago" && !context.linhagem) missing.push("linhagem do feiticeiro");
    if (!text) return { valid: missing.length === 0, missing: missing, unsupported: unsupported };

    var levelPattern = /(\d+)\s*[º°o]?\s*nível\s+de\s+([a-zá-ú]+)/ig, match;
    var levelStatus = levelRequirements(text, context.classe, context.nivel);
    missing = missing.concat(levelStatus.missing);
    unsupported = unsupported.concat(levelStatus.unsupported);
    remaining = remaining.replace(levelPattern, " ");

    var attributePattern = /\b(For(?:ça)?|Des(?:treza)?|Con(?:stituição)?|Int(?:eligência)?|Sab(?:edoria)?|Car(?:isma)?)\s*(\d+)\b/ig;
    while ((match = attributePattern.exec(text))) {
      var attribute = attributeNames[normalize(match[1])];
      if (!attribute) unsupported.push(match[0]);
      else if (number(context.attributes[attribute]) < Number(match[2])) missing.push(match[1] + " " + match[2]);
      remaining = remaining.replace(match[0], " ");
    }

    var trainingPattern = /treinad[oa]s?\s+em\s+([^,;]+)/ig;
    while ((match = trainingPattern.exec(text))) {
      var trainedSkills = match[1].split(/\s+e\s+|\s*,\s*/i).map(function (name) {
        return /^\s*of[ií]cio\s*\(/i.test(name) ? name.trim() : name.replace(/\s*\([^)]*\)/g, "").trim();
      });
      trainedSkills.forEach(function (name) {
        var id = skillId(name);
        if (!id) unsupported.push("treinado em " + name);
        else if (context.trained.indexOf(id) === -1) missing.push("treinado em " + name);
      });
      remaining = remaining.replace(match[0], " ");
    }

    var proficiencyPattern = /profici[eê]ncia\s+(?:com|em)\s+([^,;]+)/ig;
    while ((match = proficiencyPattern.exec(text))) {
      var proficiencies = match[1].split(/\s+e\s+|\s*,\s*/i).map(function (item) { return normalize(item); }).filter(Boolean);
      proficiencies.forEach(function (proficiency) {
        var found = (context.proficiencies || []).some(function (item) { return normalize(item).indexOf(proficiency) !== -1; });
        if (!found) missing.push("proficiência " + proficiency);
      });
      remaining = remaining.replace(match[0], " ");
    }

    var pathMatch = remaining.match(/\b(mago|bruxo|feiticeiro)(?:\s+ou\s+(mago|bruxo|feiticeiro))?\b/i);
    if (pathMatch) {
      var path = arcanistPath({ classe: context.classe, magias_caminho: context.caminho });
      if (![pathMatch[1], pathMatch[2]].filter(Boolean).some(function (name) { return normalize(name) === normalize(path); })) missing.push("caminho " + pathMatch[0]);
      remaining = remaining.replace(pathMatch[0], " ");
    }

    var devotionPattern = /devoto\s+de\s+(?:uma\s+divindade\s*\([^)]*\)|um\s+deus\s+maior|[^,;]+)/ig;
    while ((match = devotionPattern.exec(text))) {
      if (!context.patrono) missing.push("devoção a uma divindade");
      else if (/\(|deus\s+maior/i.test(match[0])) unsupported.push(match[0] + " — confira a equivalência em Beastheim");
      remaining = remaining.replace(match[0], " ");
    }

    var missalPattern = /qualquer\s+poder\s+de\s+missa/ig;
    while ((match = missalPattern.exec(text))) {
      var hasMass = context.powers.some(function (name) { return normalize(name).indexOf("missa ") === 0; });
      if (!hasMass) missing.push("qualquer poder de Missa");
      remaining = remaining.replace(match[0], " ");
    }

    remaining = remaining.replace(/[()[\].]/g, " ").replace(/\s+/g, " ").trim();
    if (remaining) {
      var knownNames = context.powers.concat(context.features).map(function (name) { return normalize(name); });
      function hasKnownPower(name) {
        return knownNames.indexOf(normalize(name)) !== -1;
      }
      if (!hasKnownPower(remaining)) {
        remaining.split(/\s*[,;]\s*/).filter(Boolean).forEach(function (clause) {
          var alternatives = clause.split(/\s+ou\s+/i);
          var satisfied = alternatives.some(function (alternative) {
            return alternative.split(/\s+e\s+/i).every(hasKnownPower);
          });
          if (!satisfied) unsupported.push(clause);
        });
      }
    }
    return { valid: missing.length === 0 && unsupported.length === 0, missing: missing, unsupported: unsupported };
  }
  var repeatablePowers = {
    "Especialização em Arma": "arma", "Golpe Pessoal": "golpe",
    "Proficiência": "proficiência", "Foco em Arma": "arma",
    "Foco em Perícia": "perícia", "Foco em Magia": "magia",
    "Treinamento em Perícia": "perícia", "Aumento de Atributo": "atributo",
    "Conhecimento Mágico": "par de magias", "Aumentar Repertório": "par de magias"
  };
  function isSpellLearningPower(name) {
    return name === "Conhecimento Mágico" || name === "Aumentar Repertório";
  }
  function spellChoices(value) {
    var names = String(value || "").split(";").map(function (name) { return name.trim(); }).filter(Boolean);
    return names.length === 2 && normalize(names[0]) !== normalize(names[1]) ? names : [];
  }
  var specialtyPowers = Object.assign({
    "Mestre em Arma": "arma", "Especialista em Escola": "escola",
    "Mestre em Escola": "escola", "Orar": "magia divina de 1º círculo"
  }, repeatablePowers);
  function attributeId(name) { return attributeNames[normalize(name)] || ""; }
  function levelTier(level) { return level < 5 ? 1 : level < 11 ? 2 : level < 17 ? 3 : 4; }
  var weaponGroups = {
    simples: ["Adaga", "Espada curta", "Foice", "Clava", "Lança", "Maça", "Bordão", "Pique", "Tacape", "Azagaia", "Besta leve", "Funda", "Arco curto"],
    marciais: ["Machadinha", "Cimitarra", "Espada longa", "Florete", "Machado de batalha", "Mangual", "Martelo de guerra", "Picareta", "Tridente", "Alabarda", "Alfange", "Gadanho", "Lança montada", "Machado de guerra", "Marreta", "Montante", "Arco longo", "Besta pesada"],
    exoticas: ["Chicote", "Espada bastarda", "Katana", "Machado anão", "Corrente de espinhos", "Machado táurico", "Rede"],
    fogo: ["Pistola", "Mosquete"]
  };
  function weaponGroup(choice) {
    return Object.keys(weaponGroups).find(function (group) {
      return weaponGroups[group].some(function (weapon) { return normalize(weapon) === normalize(choice); });
    });
  }
  var strikeEffects = [
    { id: "amplo", label: "Amplo", cost: 3 },
    { id: "atordoante", label: "Atordoante", cost: 2 },
    { id: "brutal", label: "Brutal", cost: 1 },
    { id: "conjurador", label: "Conjurador", cost: 1 },
    { id: "destruidor", label: "Destruidor", cost: 2 },
    { id: "distante", label: "Distante", cost: 1 },
    { id: "elemental_acido", label: "Elemental: ácido", cost: 2, max: null },
    { id: "elemental_eletricidade", label: "Elemental: eletricidade", cost: 2, max: null },
    { id: "elemental_fogo", label: "Elemental: fogo", cost: 2, max: null },
    { id: "elemental_frio", label: "Elemental: frio", cost: 2, max: null },
    { id: "impactante", label: "Impactante", cost: 1 },
    { id: "letal", label: "Letal", cost: 2, max: 2 },
    { id: "penetrante", label: "Penetrante", cost: 1 },
    { id: "preciso", label: "Preciso", cost: 1 },
    { id: "qualquer", label: "Qualquer Arma", cost: 1 },
    { id: "ricocheteante", label: "Ricocheteante", cost: 1 },
    { id: "teleguiado", label: "Teleguiado", cost: 1 },
    { id: "lento", label: "Lento", cost: -2 },
    { id: "perto", label: "Perto da Morte", cost: -2 },
    { id: "sacrificio", label: "Sacrifício", cost: -2 }
  ];
  function strikeStatus(strike) {
    var missing = [], unsupported = [], cost = 0, selected = 0, counts = {};
    strike = strike || {};
    strikeEffects.forEach(function (effect) {
      var raw = strike[effect.id] == null || strike[effect.id] === "" ? "0" : String(strike[effect.id]);
      var count = Number(raw);
      var max = Object.prototype.hasOwnProperty.call(effect, "max") ? effect.max : 1;
      if (!/^\d+$/.test(raw) || !Number.isSafeInteger(count) || (max !== null && count > max)) {
        missing.push("quantidade inválida de " + effect.label);
        return;
      }
      counts[effect.id] = count;
      selected += count;
      cost += count * effect.cost;
    });
    var weapon = normalize(strike.arma);
    if (!selected) missing.push("ao menos um efeito");
    if (!counts.qualquer && !weapon) missing.push("arma do golpe");
    else if (weapon && !weaponGroup(weapon)) unsupported.push("arma fora do catálogo básico");
    if (counts.ricocheteante && !counts.qualquer && weapon && ["adaga", "lanca", "azagaia", "machadinha", "tridente", "rede"].indexOf(weapon) === -1) {
      missing.push("arma de arremesso para Ricocheteante");
    }
    if (counts.conjurador) unsupported.push("Conjurador exige validar a magia, círculo, alvo e custo; ainda não automatizado");
    var signature = (counts.qualquer ? "*" : weapon) + "|" + strikeEffects.map(function (effect) {
      return counts[effect.id] || 0;
    }).join(",");
    return { valid: missing.length === 0 && unsupported.length === 0, missing: missing,
      unsupported: unsupported, cost: Math.max(1, cost), signature: signature };
  }
  function powerChoiceStatus(power, context, acquired, choice, preview) {
    var weaponFocus = power.name === "Foco em Arma";
    var evaluatedPower = weaponFocus
      ? Object.assign({}, power, { requirements: String(power.requirements || "").replace(/profici[eê]ncia\s+(?:com|em)\s+a\s+arma/ig, "") })
      : power;
    var result = prerequisiteStatus(evaluatedPower, context);
    if (power.tormentaMin && (context.tormentaCount || 0) < power.tormentaMin) {
      result.missing.push(power.tormentaMin + " outro(s) poderes da Tormenta");
      result.valid = false;
    }
    var repeatable = repeatablePowers[power.name];
    var specialty = specialtyPowers[power.name];
    if (specialty && !preview && !String(choice || "").trim()) {
      result.missing.push("informe a " + specialty + " escolhida");
      result.valid = false;
    }
    if (power.name === "Aumento de Atributo" && !preview && String(choice || "").trim() && !attributeId(choice)) {
      result.missing.push("atributo desconhecido");
      result.valid = false;
    }
    if (isSpellLearningPower(power.name) && !preview && String(choice || "").trim()) {
      var spells = spellChoices(choice);
      if (spells.length !== 2) result.missing.push("duas magias diferentes separadas por ponto e vírgula");
      else if (spells.some(function (spell) {
        return (context.spells || []).some(function (known) { return normalize(known) === normalize(spell); });
      })) result.missing.push("magia já conhecida no histórico");
      else {
        spellChoiceIssues(spells, context, power.name).forEach(function (issue) {
          if (issue.severity === "invalid") result.missing.push(issue.message);
          else if (!context.spellChoiceConfirmed) result.unsupported.push("“" + issue.message.replace(/[“”]/g, "") + "” exige conferência manual com o mestre");
        });
      }
      result.valid = result.missing.length === 0 && result.unsupported.length === 0;
    }
    if (power.name === "Orar" && !preview && String(choice || "").trim()) {
      var prayerSpells = spellNamesFromText(choice);
      if (prayerSpells.length !== 1) result.missing.push("informe uma única magia divina de 1º círculo");
      else if ((context.spells || []).some(function (known) { return normalize(known) === normalize(prayerSpells[0]); })) result.missing.push("magia já conhecida no histórico");
      else spellChoiceIssues(prayerSpells, context, power.name).forEach(function (issue) {
        if (issue.severity === "invalid") result.missing.push(issue.message);
        else if (!context.spellChoiceConfirmed) result.unsupported.push("“" + issue.message.replace(/[“”]/g, "") + "” exige conferência manual com o mestre");
      });
      result.valid = result.missing.length === 0 && result.unsupported.length === 0;
    }
    if (["Especialista em Escola", "Mestre em Escola"].indexOf(power.name) !== -1 && !preview && String(choice || "").trim()) {
      if (spellSchools().indexOf(choice) === -1) result.missing.push("escola de magia desconhecida");
      if (power.name === "Mestre em Escola" && !acquired.some(function (entry) {
        return typeof entry !== "string" && normalize(entry.name) === normalize("Especialista em Escola")
          && normalize(entry.choice) === normalize(choice);
      })) result.missing.push("Especialista em Escola com a mesma escola");
      result.valid = result.missing.length === 0 && result.unsupported.length === 0;
    }
    if ((weaponFocus || power.name === "Especialização em Arma" || power.name === "Mestre em Arma") && !preview && String(choice || "").trim()) {
      var group = weaponGroup(choice);
      if (!group) result.unsupported.push("arma não consta do catálogo básico; confira armas naturais ou especiais com o mestre");
      else if (weaponFocus && group !== "simples") {
        var proficiencyName = { marciais: "armas marciais", exoticas: "armas exoticas", fogo: "armas de fogo" }[group];
        var weaponProficiencies = (context.proficiencies || []).map(normalize);
        var martialTwoHanded = ["katana", "espada bastarda"].indexOf(normalize(choice)) !== -1
          && weaponProficiencies.indexOf("armas marciais") !== -1;
        if (weaponProficiencies.indexOf(proficiencyName) === -1 && weaponProficiencies.indexOf(normalize(choice)) === -1 && !martialTwoHanded) {
          result.missing.push("proficiência com " + choice);
        }
      }
      result.valid = result.missing.length === 0 && result.unsupported.length === 0;
    }
    if (power.name === "Mestre em Arma" && !preview && String(choice || "").trim()
      && !acquired.some(function (entry) {
        return typeof entry !== "string" && normalize(entry.name) === normalize("Especialização em Arma")
          && normalize(entry.choice) === normalize(choice);
      })) {
      result.missing.push("Especialização em Arma com a arma escolhida");
      result.valid = false;
    }
    if (power.name === "Golpe Pessoal" && !preview) {
      var strike = strikeStatus(context.personalStrike);
      result.missing = result.missing.concat(strike.missing);
      result.unsupported = result.unsupported.concat(strike.unsupported);
      result.valid = result.missing.length === 0 && result.unsupported.length === 0;
    }
    if (power.name === "Proficiência" && !preview && String(choice || "").trim()) {
      var proficiency = normalize(choice);
      var allowed = ["armas marciais", "armas de fogo", "armaduras pesadas", "escudos", "armas exoticas"];
      var known = (context.proficiencies || []).map(normalize);
      if (allowed.indexOf(proficiency) === -1) result.missing.push("proficiência inválida");
      else if (known.indexOf(proficiency) !== -1) result.missing.push("proficiência já obtida");
      else if (proficiency === "armas exoticas" && known.indexOf("armas marciais") === -1) result.missing.push("proficiência com armas marciais");
      result.valid = result.missing.length === 0 && result.unsupported.length === 0;
    }
    if ((power.name === "Foco em Perícia" || power.name === "Treinamento em Perícia") && !preview && String(choice || "").trim()) {
      var skill = skillId(choice);
      if (!skill) result.missing.push("perícia desconhecida");
      else if (skill === "oficio") result.unsupported.push("Ofício exige uma especialidade; a ficha ainda não valida essa escolha");
      else if (power.name === "Foco em Perícia" && (skill === "luta" || skill === "pontaria")) result.missing.push("Foco em Perícia não se aplica a Luta ou Pontaria");
      else if (power.name === "Foco em Perícia" && context.trained.indexOf(skill) === -1) result.missing.push("treinamento na perícia escolhida");
      else if (power.name === "Treinamento em Perícia" && context.trained.indexOf(skill) !== -1) result.missing.push("perícia já treinada");
      result.valid = result.missing.length === 0 && result.unsupported.length === 0;
    }
    var historicalSpells = context.knownSpellsAtLevel || context.spells || [];
    if (power.name === "Foco em Magia" && !preview && String(choice || "").trim()
      && !historicalSpells.some(function (spell) { return normalize(spell) === normalize(choice); })) {
      result.missing.push("magia escolhida não registrada como conhecida naquele nível; informe o histórico manual");
      result.valid = false;
    }
    if (acquired.some(function (entry) {
      var name = typeof entry === "string" ? entry : entry.name;
      var previousChoice = typeof entry === "string" ? "" : entry.choice;
      if (normalize(name) !== normalize(power.name)) return false;
      if (!repeatable) return true;
      if (preview) return false;
      if (power.name === "Aumento de Atributo") {
        return typeof entry === "string" || !entry.level || !attributeId(previousChoice)
          || (attributeId(previousChoice) === attributeId(choice) && levelTier(entry.level) === levelTier(context.nivel));
      }
      if (isSpellLearningPower(power.name)) {
        var oldSpells = spellChoices(previousChoice), newSpells = spellChoices(choice);
        return oldSpells.length !== 2 || newSpells.some(function (spell) {
          return oldSpells.some(function (old) { return normalize(old) === normalize(spell); });
        });
      }
      if (power.name === "Golpe Pessoal") {
        return typeof entry === "string" || !entry.strikeSignature
          || entry.strikeSignature === strikeStatus(context.personalStrike).signature;
      }
      return !previousChoice || normalize(previousChoice) === normalize(choice);
    })) {
      result.missing.push(repeatable ? "escolha repetida ou anterior sem detalhe; confira a escolha anterior" : "poder já escolhido");
      result.valid = false;
    }
    return result;
  }
  return {
    normalize: normalize,
    attributePoints: attributePoints,
    canAdjustAttribute: canAdjustAttribute,
    arcanistPath: arcanistPath,
    arcanistProgress: arcanistProgress,
    arcanistSpellStatus: arcanistSpellStatus,
    spellAttribute: spellAttribute,
    spellDC: spellDC,
    knownSpells: knownSpells,
    spellSchools: spellSchools,
    spellCircleAtLevel: spellCircleAtLevel,
    spellValidation: spellValidation,
    spellChoiceIssues: spellChoiceIssues,
    spellEntries: spellEntries,
    originPlan: originPlan,
    skillId: skillId,
    externalPowerPlan: externalPowerPlan,
    tormentaNames: tormentaNames,
    tormentaPenalty: tormentaPenalty,
    derivePowerHistory: derivePowerHistory,
    applyTormentaEffects: applyTormentaEffects,
    tormentaSummary: tormentaSummary,
    powerChoiceStatus: powerChoiceStatus,
    repeatablePowers: repeatablePowers,
    specialtyPowers: specialtyPowers,
    attributeId: attributeId,
    levelTier: levelTier,
    isSpellLearningPower: isSpellLearningPower,
    spellChoices: spellChoices,
    strikeEffects: strikeEffects,
    strikeStatus: strikeStatus,
    classFeatures: classFeatures,
    classPowerSlots: classPowerSlots,
    applyClassEffects: applyClassEffects,
    applyArcanistEffects: applyArcanistEffects,
    trainingPlan: trainingPlan,
    prerequisiteStatus: prerequisiteStatus
  };
}());
if (typeof module !== "undefined" && module.exports) module.exports = T20Rules;
